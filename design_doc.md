下面给你一个**可落地的技术方案**，目标是复刻这个效果：

> 一张“3D 发票 / 小票 / receipt”漂浮在网页里，能拖拽、弯曲、抖动、恢复，有纸张质感、撕裂边缘、热敏票据文字，并且可以用真实发票数据动态渲染。

---

# 3D Animated Invoice / Receipt 技术方案

## 1. 最终效果定义

这个项目不是传统的 invoice generator，而是一个 **3D interactive document UI**。

用户看到的是：

1. 一张发票 / 小票悬浮在 3D 空间中。
2. 发票内容是真实 UI 数据生成的，比如订单号、商家、金额、税费、商品明细。
3. 发票不是静态图片，而是一个可变形的 3D 纸面。
4. 鼠标移动或拖拽时，纸张会被拉扯、弯曲、波动。
5. 松手后，纸张会像软纸一样逐渐恢复原状。
6. 边缘可以做成热敏小票那种轻微撕裂、不规则的纸边。
7. 整体可以用于 landing page、账单展示、支付成功页、发票美化页、AI invoice preview 等场景。

---

# 2. 推荐技术栈

## 前端框架

建议用：

```text
Next.js / React
TypeScript
React Three Fiber
Three.js
@react-three/drei
Framer Motion
Tailwind CSS
```

如果你想更快落地，建议：

```text
React + Vite + React Three Fiber
```

如果未来要做成 SaaS 页面或内部组件库，建议：

```text
Next.js + React Three Fiber + Tailwind
```

---

# 3. 核心架构

整体拆成 5 层：

```text
Invoice Data
   ↓
Canvas Receipt Renderer
   ↓
CanvasTexture
   ↓
3D Deformable Paper Mesh
   ↓
Interaction + Physics Simulation
```

对应模块：

```text
src/
  components/
    Receipt3D/
      ReceiptScene.tsx
      ReceiptMesh.tsx
      ReceiptCanvas.ts
      ClothSimulation.ts
      usePointerInteraction.ts
      receiptTypes.ts
      receiptStyle.ts
```

---

# 4. 技术核心一：用 Canvas 动态画发票

不要先把发票做成 HTML 再截图。更稳定的方案是：**直接用 Canvas 画发票内容**，然后把 Canvas 变成 Three.js 的 `CanvasTexture`。

## 为什么用 Canvas？

因为 Three.js 不能直接把复杂 HTML 稳定映射到会变形的 mesh 上。Canvas 更适合：

```text
数据可控
字体可控
尺寸可控
可导出 texture
性能好
可动态更新
```

## 输入数据结构

```ts
export type ReceiptItem = {
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
};

export type ReceiptData = {
  merchantName: string;
  merchantAddress?: string;
  invoiceNo: string;
  date: string;
  customerName?: string;
  currency: string;
  items: ReceiptItem[];
  subtotal: number;
  tax: number;
  discount?: number;
  total: number;
  paymentMethod?: string;
  note?: string;
};
```

## Canvas 渲染逻辑

```ts
export function createReceiptCanvas(data: ReceiptData) {
  const width = 800;
  const height = 1400;
  const dpr = window.devicePixelRatio || 1;

  const canvas = document.createElement("canvas");
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  const ctx = canvas.getContext("2d")!;
  ctx.scale(dpr, dpr);

  // background
  ctx.fillStyle = "#f8f3e8";
  ctx.fillRect(0, 0, width, height);

  // paper noise 可以后面加
  ctx.fillStyle = "#111";
  ctx.textAlign = "center";
  ctx.font = "bold 42px monospace";
  ctx.fillText(data.merchantName, width / 2, 80);

  ctx.font = "20px monospace";
  ctx.fillText(data.merchantAddress || "", width / 2, 120);

  drawDashedLine(ctx, 60, 160, width - 60);

  ctx.textAlign = "left";
  ctx.font = "22px monospace";
  ctx.fillText(`Invoice: ${data.invoiceNo}`, 60, 210);
  ctx.fillText(`Date: ${data.date}`, 60, 245);

  drawDashedLine(ctx, 60, 285, width - 60);

  let y = 340;
  data.items.forEach((item) => {
    ctx.fillText(item.name, 60, y);
    ctx.textAlign = "right";
    ctx.fillText(`${item.total.toFixed(2)}`, width - 60, y);
    ctx.textAlign = "left";
    ctx.fillText(`${item.quantity} x ${item.unitPrice.toFixed(2)}`, 80, y + 30);
    y += 80;
  });

  drawDashedLine(ctx, 60, y, width - 60);
  y += 60;

  drawAmountRow(ctx, "Subtotal", data.subtotal, width, y);
  y += 40;
  drawAmountRow(ctx, "Tax", data.tax, width, y);
  y += 40;

  if (data.discount) {
    drawAmountRow(ctx, "Discount", -data.discount, width, y);
    y += 40;
  }

  ctx.font = "bold 30px monospace";
  drawAmountRow(ctx, "Total", data.total, width, y);
  y += 80;

  ctx.textAlign = "center";
  ctx.font = "20px monospace";
  ctx.fillText(data.note || "Thank you for your purchase", width / 2, y);

  return canvas;
}

function drawDashedLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y: number,
  x2: number
) {
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = "#333";
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function drawAmountRow(
  ctx: CanvasRenderingContext2D,
  label: string,
  value: number,
  width: number,
  y: number
) {
  ctx.textAlign = "left";
  ctx.fillText(label, 60, y);
  ctx.textAlign = "right";
  ctx.fillText(value.toFixed(2), width - 60, y);
}
```

然后在 Three.js 里：

```ts
const canvas = createReceiptCanvas(data);
const texture = new THREE.CanvasTexture(canvas);
texture.needsUpdate = true;
```

---

# 5. 技术核心二：把发票贴到 3D 纸张上

纸张本质是一个高细分平面：

```ts
const geometry = new THREE.PlaneGeometry(width, height, segmentsX, segmentsY);
```

例如：

```ts
width = 3
height = 5
segmentsX = 40
segmentsY = 80
```

细分越多，变形越柔顺，但性能越高。

基础 mesh：

```tsx
<mesh ref={meshRef}>
  <planeGeometry args={[3, 5, 40, 80]} />
  <meshStandardMaterial
    map={receiptTexture}
    side={THREE.DoubleSide}
    roughness={0.8}
    metalness={0}
  />
</mesh>
```

但是要做“软纸变形”，不能只用静态 geometry。你需要每帧更新顶点。

---

# 6. 技术核心三：纸张物理模拟

这里有两个路线。

## 路线 A：简化版，适合快速实现

不用完整 cloth simulation，只用 shader 或 sine wave 做波动。

优点：

```text
实现快
性能好
足够好看
适合 landing page
```

缺点：

```text
交互真实感弱
拖拽弯曲不自然
```

做法：

```ts
z = sin(x * 3 + time) * 0.04 + sin(y * 2 + time) * 0.03
```

鼠标靠近时增加局部 displacement。

## 路线 B：Verlet cloth simulation，效果最接近原 demo

这个更像原版。

核心思想：

每个顶点都是一个 particle。每个 particle 保存：

```ts
position
previousPosition
originalPosition
force
pinned
```

每帧做：

```text
1. apply forces
2. verlet integrate
3. solve constraints
4. recovery force
5. write positions back to geometry
```

---

# 7. ClothSimulation 设计

## Particle 类型

```ts
type Vec3 = {
  x: number;
  y: number;
  z: number;
};

type Particle = {
  position: Vec3;
  previous: Vec3;
  original: Vec3;
  force: Vec3;
  pinned?: boolean;
};
```

## Constraint 类型

```ts
type Constraint = {
  a: number;
  b: number;
  restLength: number;
  stiffness: number;
};
```

每个 particle 连接上下左右邻居：

```text
structural constraints:
left-right
top-bottom

optional:
diagonal constraints
bend constraints
```

## 初始化

```ts
class ClothSimulation {
  particles: Particle[] = [];
  constraints: Constraint[] = [];

  width: number;
  height: number;
  cols: number;
  rows: number;

  damping = 0.96;
  recovery = 0.015;
  constraintIterations = 4;

  constructor(width: number, height: number, cols: number, rows: number) {
    this.width = width;
    this.height = height;
    this.cols = cols;
    this.rows = rows;

    this.createParticles();
    this.createConstraints();
  }

  private index(x: number, y: number) {
    return y * (this.cols + 1) + x;
  }

  private createParticles() {
    for (let y = 0; y <= this.rows; y++) {
      for (let x = 0; x <= this.cols; x++) {
        const px = (x / this.cols - 0.5) * this.width;
        const py = (0.5 - y / this.rows) * this.height;
        const pz = 0;

        const pos = { x: px, y: py, z: pz };

        this.particles.push({
          position: { ...pos },
          previous: { ...pos },
          original: { ...pos },
          force: { x: 0, y: 0, z: 0 },
        });
      }
    }
  }

  private createConstraints() {
    for (let y = 0; y <= this.rows; y++) {
      for (let x = 0; x <= this.cols; x++) {
        if (x < this.cols) {
          this.addConstraint(this.index(x, y), this.index(x + 1, y), 1);
        }
        if (y < this.rows) {
          this.addConstraint(this.index(x, y), this.index(x, y + 1), 1);
        }
        if (x < this.cols && y < this.rows) {
          this.addConstraint(this.index(x, y), this.index(x + 1, y + 1), 0.7);
          this.addConstraint(this.index(x + 1, y), this.index(x, y + 1), 0.7);
        }
      }
    }
  }

  private addConstraint(a: number, b: number, stiffness: number) {
    const pa = this.particles[a].position;
    const pb = this.particles[b].position;
    const restLength = distance(pa, pb);

    this.constraints.push({
      a,
      b,
      restLength,
      stiffness,
    });
  }

  step(dt: number, time: number) {
    this.integrate(dt, time);

    for (let i = 0; i < this.constraintIterations; i++) {
      this.solveConstraints();
    }

    this.clearForces();
  }

  private integrate(dt: number, time: number) {
    for (const p of this.particles) {
      if (p.pinned) continue;

      // idle floating
      const wave =
        Math.sin(p.original.x * 2.0 + time * 1.4) * 0.001 +
        Math.sin(p.original.y * 1.5 + time * 1.1) * 0.001;

      p.force.z += wave;

      // recovery force
      p.force.x += (p.original.x - p.position.x) * this.recovery;
      p.force.y += (p.original.y - p.position.y) * this.recovery;
      p.force.z += (p.original.z - p.position.z) * this.recovery;

      const vx = (p.position.x - p.previous.x) * this.damping;
      const vy = (p.position.y - p.previous.y) * this.damping;
      const vz = (p.position.z - p.previous.z) * this.damping;

      const next = {
        x: p.position.x + vx + p.force.x * dt * dt,
        y: p.position.y + vy + p.force.y * dt * dt,
        z: p.position.z + vz + p.force.z * dt * dt,
      };

      p.previous = { ...p.position };
      p.position = next;
    }
  }

  private solveConstraints() {
    for (const c of this.constraints) {
      const p1 = this.particles[c.a];
      const p2 = this.particles[c.b];

      const dx = p2.position.x - p1.position.x;
      const dy = p2.position.y - p1.position.y;
      const dz = p2.position.z - p1.position.z;

      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.0001;
      const diff = (dist - c.restLength) / dist;

      const correction = 0.5 * c.stiffness * diff;

      const cx = dx * correction;
      const cy = dy * correction;
      const cz = dz * correction;

      if (!p1.pinned) {
        p1.position.x += cx;
        p1.position.y += cy;
        p1.position.z += cz;
      }

      if (!p2.pinned) {
        p2.position.x -= cx;
        p2.position.y -= cy;
        p2.position.z -= cz;
      }
    }
  }

  applyForceToNearestPoint(point: Vec3, force: Vec3, radius = 0.4) {
    for (const p of this.particles) {
      const d = distance(p.position, point);
      if (d < radius) {
        const strength = 1 - d / radius;
        p.force.x += force.x * strength;
        p.force.y += force.y * strength;
        p.force.z += force.z * strength;
      }
    }
  }

  clearForces() {
    for (const p of this.particles) {
      p.force.x = 0;
      p.force.y = 0;
      p.force.z = 0;
    }
  }
}

function distance(a: Vec3, b: Vec3) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
```

---

# 8. 把物理模拟写回 Three.js Geometry

在 React Three Fiber 里：

```tsx
useFrame(({ clock }) => {
  const mesh = meshRef.current;
  if (!mesh) return;

  simulation.current.step(1 / 60, clock.elapsedTime);

  const geometry = mesh.geometry as THREE.BufferGeometry;
  const position = geometry.attributes.position as THREE.BufferAttribute;

  const particles = simulation.current.particles;

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    position.setXYZ(i, p.position.x, p.position.y, p.position.z);
  }

  position.needsUpdate = true;
  geometry.computeVertexNormals();
});
```

注意：`PlaneGeometry` 的顶点数量必须和 simulation 的 particle 数量一致。

如果你的 `PlaneGeometry args={[3, 5, 40, 80]}`，那么顶点数量是：

```text
(40 + 1) * (80 + 1)
```

simulation 也要用：

```ts
new ClothSimulation(3, 5, 40, 80)
```

---

# 9. 鼠标拖拽交互

核心用 `Raycaster`。

React Three Fiber 可以直接在 mesh 上监听：

```tsx
<mesh
  ref={meshRef}
  onPointerDown={handlePointerDown}
  onPointerMove={handlePointerMove}
  onPointerUp={handlePointerUp}
>
```

## 交互逻辑

```text
pointer down:
  记录 hit point
  找最近 particle
  设置 dragging = true

pointer move:
  raycaster 得到新的 hit point
  计算 delta
  对附近 particles 加 force
  或者直接把 selected particle 拉到目标位置

pointer up:
  dragging = false
  松手后 recovery force 自动恢复纸张
```

## 简化实现

```ts
function usePointerInteraction(simulationRef: React.RefObject<ClothSimulation>) {
  const dragging = useRef(false);
  const lastPoint = useRef<THREE.Vector3 | null>(null);

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    dragging.current = true;
    lastPoint.current = e.point.clone();
  };

  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!dragging.current || !lastPoint.current) return;

    const current = e.point.clone();
    const delta = current.clone().sub(lastPoint.current);

    simulationRef.current?.applyForceToNearestPoint(
      { x: current.x, y: current.y, z: current.z },
      {
        x: delta.x * 4,
        y: delta.y * 4,
        z: 0.08,
      },
      0.5
    );

    lastPoint.current = current;
  };

  const onPointerUp = () => {
    dragging.current = false;
    lastPoint.current = null;
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
  };
}
```

---

# 10. 纸张撕裂边缘效果

有三种方案。

## 方案 A：Canvas 上画不规则边缘

最简单。你在 Canvas 渲染发票背景时，不是画完整矩形，而是画一个带随机边缘的 polygon。

但问题是：Canvas 本身仍是矩形 texture，透明区域要处理 alpha。

适合：

```text
轻度不规则纸边
不用真实几何撕裂
```

## 方案 B：修改 PlaneGeometry 边缘顶点

这个效果更真实。

初始化 particles 时，对左右边缘和底部边缘加随机偏移：

```ts
if (x === 0 || x === cols || y === rows) {
  px += randomNoise * 0.03;
  py += randomNoise * 0.03;
}
```

尤其是底边：

```ts
if (y === rows) {
  py += Math.random() * 0.08;
}
```

这样 mesh 本身就是不规则边缘。

## 方案 C：Alpha mask texture

做一个 alpha mask，白色区域显示，黑色区域透明。适合复杂撕裂边。

```ts
material.alphaMap = tornEdgeAlphaTexture;
material.transparent = true;
```

建议第一版用 **方案 B + Canvas 背景留白**，效果最稳定。

---

# 11. 纸张质感

可以叠加几个视觉层。

## Canvas 噪声

在 Canvas 上加轻微 noise：

```ts
const imageData = ctx.getImageData(0, 0, width, height);
const dataArray = imageData.data;

for (let i = 0; i < dataArray.length; i += 4) {
  const noise = (Math.random() - 0.5) * 10;
  dataArray[i] += noise;
  dataArray[i + 1] += noise;
  dataArray[i + 2] += noise;
}

ctx.putImageData(imageData, 0, 0);
```

## Three.js 材质

```tsx
<meshStandardMaterial
  map={texture}
  roughness={0.92}
  metalness={0}
  side={THREE.DoubleSide}
/>
```

## 灯光

```tsx
<ambientLight intensity={0.8} />
<directionalLight position={[4, 5, 6]} intensity={1.2} />
<pointLight position={[-3, -2, 4]} intensity={0.5} />
```

## 阴影

```tsx
<mesh receiveShadow>
  <planeGeometry args={[10, 10]} />
  <shadowMaterial opacity={0.18} />
</mesh>
```

---

# 12. React 组件结构示例

## ReceiptScene.tsx

```tsx
import { Canvas } from "@react-three/fiber";
import { Environment, Float } from "@react-three/drei";
import { ReceiptMesh } from "./ReceiptMesh";
import { ReceiptData } from "./receiptTypes";

export function ReceiptScene({ data }: { data: ReceiptData }) {
  return (
    <div className="relative h-[700px] w-full overflow-hidden rounded-3xl bg-neutral-950">
      <Canvas
        camera={{ position: [0, 0, 7], fov: 35 }}
        shadows
        dpr={[1, 2]}
      >
        <ambientLight intensity={0.8} />
        <directionalLight position={[4, 5, 6]} intensity={1.2} castShadow />

        <Float speed={1.2} rotationIntensity={0.25} floatIntensity={0.35}>
          <ReceiptMesh data={data} />
        </Float>

        <Environment preset="city" />
      </Canvas>

      <div className="pointer-events-none absolute left-6 top-6 text-white">
        <div className="text-sm uppercase tracking-[0.3em] text-white/50">
          Interactive invoice
        </div>
        <div className="mt-2 text-3xl font-semibold">
          Drag the receipt
        </div>
      </div>
    </div>
  );
}
```

## ReceiptMesh.tsx

```tsx
import { useMemo, useRef } from "react";
import { useFrame, ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { createReceiptCanvas } from "./ReceiptCanvas";
import { ClothSimulation } from "./ClothSimulation";
import { ReceiptData } from "./receiptTypes";

export function ReceiptMesh({ data }: { data: ReceiptData }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const dragging = useRef(false);
  const lastPoint = useRef<THREE.Vector3 | null>(null);

  const width = 3;
  const height = 5;
  const cols = 40;
  const rows = 80;

  const texture = useMemo(() => {
    const canvas = createReceiptCanvas(data);
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }, [data]);

  const simulation = useMemo(() => {
    return new ClothSimulation(width, height, cols, rows);
  }, []);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    simulation.step(1 / 60, clock.elapsedTime);

    const geometry = mesh.geometry as THREE.BufferGeometry;
    const position = geometry.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < simulation.particles.length; i++) {
      const p = simulation.particles[i];
      position.setXYZ(i, p.position.x, p.position.y, p.position.z);
    }

    position.needsUpdate = true;
    geometry.computeVertexNormals();
  });

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    dragging.current = true;
    lastPoint.current = e.point.clone();
  };

  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!dragging.current || !lastPoint.current) return;

    e.stopPropagation();

    const current = e.point.clone();
    const delta = current.clone().sub(lastPoint.current);

    simulation.applyForceToNearestPoint(
      { x: current.x, y: current.y, z: current.z },
      {
        x: delta.x * 8,
        y: delta.y * 8,
        z: 0.15,
      },
      0.55
    );

    lastPoint.current = current;
  };

  const onPointerUp = () => {
    dragging.current = false;
    lastPoint.current = null;
  };

  return (
    <mesh
      ref={meshRef}
      castShadow
      receiveShadow
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
    >
      <planeGeometry args={[width, height, cols, rows]} />
      <meshStandardMaterial
        map={texture}
        side={THREE.DoubleSide}
        roughness={0.92}
        metalness={0}
      />
    </mesh>
  );
}
```

---

# 13. 性能优化

## 关键性能风险

最重的部分是：

```text
每帧更新几千个顶点
每帧求 constraints
每帧 computeVertexNormals
```

如果用：

```text
cols = 40
rows = 80
particles = 3321
```

这已经不轻了。

## 优化建议

第一版建议：

```text
cols = 24
rows = 48
```

即：

```text
25 * 49 = 1225 particles
```

已经够用了。

## 参数建议

```ts
const config = {
  width: 3,
  height: 5,
  cols: 24,
  rows: 48,
  damping: 0.965,
  recovery: 0.012,
  constraintIterations: 3,
};
```

如果用户设备性能好，再升到：

```ts
cols = 40
rows = 80
```

## computeVertexNormals 优化

`geometry.computeVertexNormals()` 很贵。

可以：

```text
每 2-3 帧算一次
或者不用 StandardMaterial，改 MeshBasicMaterial
或者用 shader 模拟光照
```

第一版可以先保留，效果更好。

---

# 14. 交互体验设计

## 鼠标 hover

hover 时让纸张微微鼓起：

```ts
simulation.applyForceToNearestPoint(point, { x: 0, y: 0, z: 0.03 }, 0.35);
```

## 拖拽

拖拽时：

```text
鼠标移动越快，纸张变形越大
受力区域不能太小，否则会尖锐变形
受力区域建议 radius = 0.4 ~ 0.7
```

## 松手恢复

通过 recovery force 自动实现：

```ts
p.force += (original - current) * recovery
```

## 背景动效

可以用很轻的光晕：

```tsx
<div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.12),transparent_55%)]" />
```

不要太花，否则发票细节看不清。

---

# 15. Invoice 展示风格建议

如果你是做“发票 UI 展示优化”，不建议做普通 A4 invoice。更适合这种 3D 动效的是：

## 风格 A：热敏小票

最适合这个方案。

```text
窄长
monospace 字体
虚线分割
黑白灰
底部撕裂边
轻微纸张泛黄
```

## 风格 B：Stripe invoice card

适合 SaaS。

```text
更干净
白色卡片
品牌 logo
付款状态 badge
金额大标题
交易明细
```

## 风格 C：AI generated invoice preview

适合你内部 agent / OpenClaw / Hermes 这种产品展示。

```text
上方：INVOICE GENERATED
中间：商家、商品、税费
底部：AI verified / exported / synced
```

---

# 16. MVP 版本范围

第一版不要做太复杂，建议只做这些：

```text
1. React Three Fiber 场景
2. Canvas 动态画 receipt
3. CanvasTexture 贴到 PlaneGeometry
4. 纸张 idle wave
5. 鼠标拖拽产生局部变形
6. 松手自动恢复
7. 撕裂底边
```

先不要做：

```text
真实 PDF 导入
OCR
多页发票
HTML to canvas
复杂材质
真实纸张碰撞
```

---

# 17. MVP 开发顺序

## Step 1：先做静态 3D 发票

目标：

```text
Canvas 能画发票
Three.js 能显示这张发票
```

验收：

```text
发票文字清晰
比例正确
可以旋转看
```

## Step 2：加入 Float 动效

目标：

```text
发票轻微漂浮
有高级感
```

验收：

```text
不交互时也不是死图
```

## Step 3：加入顶点波动

目标：

```text
纸张有轻微柔软感
```

验收：

```text
像纸，不像硬板
```

## Step 4：加入鼠标受力

目标：

```text
鼠标拖动局部区域，纸张会变形
```

验收：

```text
拖拽明显
松手恢复
不会炸 mesh
```

## Step 5：撕裂边缘和质感

目标：

```text
不像普通矩形图片
```

验收：

```text
底部有不规则撕裂
纸面有微弱噪声
```

---

# 18. 参数调试表

| 参数                   |         推荐值 | 作用      |
| -------------------- | ----------: | ------- |
| width                |           3 | 纸张宽度    |
| height               |           5 | 纸张高度    |
| cols                 |       24-40 | 横向细分    |
| rows                 |       48-80 | 纵向细分    |
| damping              |   0.95-0.98 | 阻尼，越高越弹 |
| recovery             |  0.008-0.02 | 恢复原状速度  |
| constraintIterations |         3-6 | 纸张稳定度   |
| dragRadius           |     0.4-0.7 | 鼠标影响范围  |
| dragForce            |        4-10 | 拖拽力度    |
| idleWave             | 0.001-0.005 | 自然波动    |

---

# 19. 可以做成产品级组件

最终 API 可以设计成这样：

```tsx
<AnimatedInvoice
  data={invoiceData}
  variant="receipt"
  interaction="drag"
  paper="thermal"
  physics={{
    quality: "medium",
    recovery: 0.012,
    damping: 0.965,
  }}
  theme={{
    background: "dark",
    accent: "blue",
  }}
/>
```

组件内部拆：

```text
AnimatedInvoice
  ├── ReceiptScene
  ├── ReceiptMesh
  ├── ReceiptCanvasRenderer
  ├── ClothSimulation
  └── PointerController
```

---

# 20. 适合你当前用途的推荐实现路线

我建议你不要一上来完整复刻原 demo，而是分两版。

## V1：视觉版

用：

```text
CanvasTexture + PlaneGeometry + shader wave + Framer Motion
```

效果已经很高级，开发快。

适合：

```text
官网 demo
内部 pitch
发票 UI 展示优化
支付成功页
```

## V2：真实交互版

加入：

```text
Verlet cloth simulation
Raycaster drag
particle constraints
torn edge geometry
```

适合：

```text
可交互 demo
作品集
产品展示页
AI invoice preview 亮点功能
```

---

# 21. 最小技术闭环

真正的技术闭环只有这几句：

```text
1. 用 Canvas 把 invoice data 画成一张 receipt texture。
2. 用 Three.js CanvasTexture 贴到高细分 PlaneGeometry。
3. 为每个 plane vertex 建一个 particle。
4. 每帧用 Verlet physics 更新 particle position。
5. 把 particle position 写回 geometry.attributes.position。
6. 用 Raycaster 把鼠标交互转换成局部 force。
7. 用 recovery force 让纸张回到原状。
```

这就是这个“会动的 3D 发票”的核心。
