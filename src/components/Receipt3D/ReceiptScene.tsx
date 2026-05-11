import { Environment, Float, ContactShadows } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import { ReceiptMesh } from "./ReceiptMesh";
import type { PhysicsQuality, ReceiptData } from "./receiptTypes";

type ReceiptSceneProps = {
  data: ReceiptData;
  quality: PhysicsQuality;
  resetSignal: number;
};

export function ReceiptScene({ data, quality, resetSignal }: ReceiptSceneProps) {
  return (
    <div className="scene-shell">
      <Canvas camera={{ position: [0, 0.08, 9], fov: 38 }} dpr={[1, 2]} shadows>
        <color attach="background" args={["#151514"]} />
        <ambientLight intensity={0.72} />
        <directionalLight position={[4.5, 5.2, 6]} intensity={1.28} castShadow />
        <pointLight position={[-3.8, -2.5, 4.2]} intensity={0.74} color="#f2d4a2" />
        <pointLight position={[2.5, -3.2, 3.1]} intensity={0.42} color="#91d5c7" />

        <Suspense fallback={null}>
          <Float speed={1.05} rotationIntensity={0.16} floatIntensity={0.22}>
            <ReceiptMesh data={data} quality={quality} resetSignal={resetSignal} />
          </Float>
          <ContactShadows position={[0, -2.96, -1.35]} opacity={0.36} blur={2.8} scale={7.6} far={6} />
          <Environment preset="warehouse" />
        </Suspense>
      </Canvas>
    </div>
  );
}
