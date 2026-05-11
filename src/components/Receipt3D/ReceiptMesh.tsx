import { ThreeEvent, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { ClothSimulation } from "./ClothSimulation";
import { createReceiptCanvas } from "./ReceiptCanvas";
import type { PhysicsQuality, ReceiptData } from "./receiptTypes";

type ReceiptMeshProps = {
  data: ReceiptData;
  quality?: PhysicsQuality;
  resetSignal?: number;
};

const QUALITY_CONFIG = {
  low: { cols: 18, rows: 36, normalEvery: 4 },
  medium: { cols: 24, rows: 48, normalEvery: 3 },
  high: { cols: 34, rows: 68, normalEvery: 2 },
} satisfies Record<PhysicsQuality, { cols: number; rows: number; normalEvery: number }>;

export function ReceiptMesh({ data, quality = "medium", resetSignal = 0 }: ReceiptMeshProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const dragging = useRef(false);
  const lastPoint = useRef<THREE.Vector3 | null>(null);
  const frameCount = useRef(0);

  const width = 3;
  const height = 5.25;
  const { cols, rows, normalEvery } = QUALITY_CONFIG[quality];

  const simulation = useMemo(() => {
    return new ClothSimulation(width, height, cols, rows, {
      damping: quality === "high" ? 0.968 : 0.964,
      recovery: quality === "low" ? 0.014 : 0.012,
      constraintIterations: quality === "high" ? 4 : 3,
    });
  }, [cols, rows, quality]);

  const texture = useMemo(() => {
    const canvas = createReceiptCanvas(data);
    const receiptTexture = new THREE.CanvasTexture(canvas);
    receiptTexture.anisotropy = 8;
    receiptTexture.colorSpace = THREE.SRGBColorSpace;
    receiptTexture.needsUpdate = true;
    return receiptTexture;
  }, [data]);

  useEffect(() => {
    return () => texture.dispose();
  }, [texture]);

  useEffect(() => {
    simulation.reset();
  }, [resetSignal, simulation]);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    simulation.step(1 / 60, clock.elapsedTime);

    const geometry = mesh.geometry;
    const position = geometry.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < simulation.particles.length; i++) {
      const particle = simulation.particles[i];
      position.setXYZ(i, particle.position.x, particle.position.y, particle.position.z);
    }

    position.needsUpdate = true;
    frameCount.current += 1;
    if (frameCount.current % normalEvery === 0) {
      geometry.computeVertexNormals();
    }
  });

  const onPointerDown = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    dragging.current = true;
    lastPoint.current = event.point.clone();
    const pointerTarget = getPointerTarget(event);
    pointerTarget?.setPointerCapture(event.pointerId);

    simulation.applyForceToNearestPoint(
      { x: event.point.x, y: event.point.y, z: event.point.z },
      { x: 0, y: 0, z: 0.55 },
      0.58,
    );
  };

  const onPointerMove = (event: ThreeEvent<PointerEvent>) => {
    const current = event.point.clone();

    if (!dragging.current || !lastPoint.current) {
      simulation.applyForceToNearestPoint(
        { x: current.x, y: current.y, z: current.z },
        { x: 0, y: 0, z: 0.018 },
        0.34,
      );
      return;
    }

    event.stopPropagation();
    const delta = current.clone().sub(lastPoint.current);
    const velocity = Math.min(delta.length() * 60, 1.2);

    simulation.applyForceToNearestPoint(
      { x: current.x, y: current.y, z: current.z },
      {
        x: delta.x * 7.6,
        y: delta.y * 7.6,
        z: 0.16 + velocity * 0.34,
      },
      0.64,
    );

    lastPoint.current = current;
  };

  const releasePointer = (event?: ThreeEvent<PointerEvent>) => {
    const pointerTarget = event ? getPointerTarget(event) : null;
    if (event && pointerTarget?.hasPointerCapture(event.pointerId)) {
      pointerTarget.releasePointerCapture(event.pointerId);
    }
    dragging.current = false;
    lastPoint.current = null;
  };

  return (
    <mesh
      ref={meshRef}
      castShadow
      receiveShadow
      rotation={[-0.04, -0.08, 0.025]}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={releasePointer}
      onPointerCancel={releasePointer}
      onLostPointerCapture={releasePointer}
    >
      <planeGeometry args={[width, height, cols, rows]} />
      <meshStandardMaterial
        map={texture}
        side={THREE.DoubleSide}
        roughness={0.91}
        metalness={0}
        transparent={false}
      />
    </mesh>
  );
}

function getPointerTarget(event: ThreeEvent<PointerEvent>) {
  return event.nativeEvent.target instanceof Element ? event.nativeEvent.target : null;
}
