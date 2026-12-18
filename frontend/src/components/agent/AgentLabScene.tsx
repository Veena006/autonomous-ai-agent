import { Canvas } from "@react-three/fiber";
import {
  Float,
  OrbitControls,
  Stars,
  Sparkles,
} from "@react-three/drei";
import { Suspense } from "react";
import * as THREE from "three";

function CentralCore() {
  return (
    <group>
      {/* Main laboratory core */}
      <mesh>
        <icosahedronGeometry args={[1.05, 2]} />
        <meshStandardMaterial
          color="#7161c9"
          emissive="#4936a0"
          emissiveIntensity={0.8}
          metalness={0.65}
          roughness={0.25}
          flatShading
        />
      </mesh>

      {/* Inner energy sphere */}
      <mesh scale={0.68}>
        <sphereGeometry args={[1, 32, 32]} />
        <meshBasicMaterial
          color="#9c8cff"
          wireframe
          transparent
          opacity={0.45}
        />
      </mesh>

      {/* Orbital rings */}
      {[1.65, 1.95, 2.25].map((radius, index) => (
        <mesh
          key={radius}
          rotation={[
            Math.PI / 2.5 + index * 0.35,
            index * 0.4,
            index * 0.25,
          ]}
        >
          <torusGeometry args={[radius, 0.009, 8, 120]} />
          <meshBasicMaterial
            color={index === 1 ? "#70dfff" : "#a78bfa"}
            transparent
            opacity={0.7}
          />
        </mesh>
      ))}
    </group>
  );
}

function FloatingStation({
  position,
  color,
  size = 0.18,
}: {
  position: [number, number, number];
  color: string;
  size?: number;
}) {
  return (
    <Float speed={1.5} rotationIntensity={0.5} floatIntensity={0.6}>
      <group position={position}>
        <mesh>
          <icosahedronGeometry args={[size, 1]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={1.2}
            metalness={0.4}
            roughness={0.3}
          />
        </mesh>

        <mesh scale={1.7}>
          <sphereGeometry args={[size, 16, 16]} />
          <meshBasicMaterial
            color={color}
            transparent
            opacity={0.12}
          />
        </mesh>
      </group>
    </Float>
  );
}

function Laboratory() {
  return (
    <>
      <ambientLight intensity={0.7} />

      <pointLight
        position={[4, 5, 5]}
        intensity={35}
        color="#a78bfa"
      />

      <pointLight
        position={[-4, -2, 3]}
        intensity={20}
        color="#65d9ff"
      />

      <Stars
        radius={90}
        depth={55}
        count={1800}
        factor={3}
        saturation={0.5}
        fade
        speed={0.5}
      />

      <Sparkles
        count={90}
        scale={12}
        size={2}
        speed={0.25}
        color="#a9b8ff"
      />

      <Float speed={0.8} rotationIntensity={0.12} floatIntensity={0.3}>
        <CentralCore />
      </Float>

      {/* Six floating mission energy nodes */}
      <FloatingStation position={[-3.1, 1.5, 0]} color="#70dfff" />
      <FloatingStation position={[3.1, 1.5, 0]} color="#f4a1d5" />
      <FloatingStation position={[-3.2, -1.2, 0]} color="#a78bfa" />
      <FloatingStation position={[3.2, -1.2, 0]} color="#f8d477" />
      <FloatingStation position={[0, 2.8, -0.5]} color="#8ee6b2" />
      <FloatingStation position={[0, -2.8, -0.5]} color="#ff9b8e" />

      <gridHelper
        args={[30, 30, "#27365c", "#18223e"]}
        position={[0, -3.4, 0]}
      />

      <OrbitControls
        enablePan={false}
        enableZoom={false}
        autoRotate
        autoRotateSpeed={0.35}
        minPolarAngle={Math.PI / 3}
        maxPolarAngle={(Math.PI * 2) / 3}
      />
    </>
  );
}

export default function AgentLabScene() {
  return (
    <div className="h-[440px] w-full overflow-hidden rounded-3xl">
      <Canvas
        camera={{ position: [0, 0, 10], fov: 42 }}
        dpr={[1, 1.5]}
        gl={{
          antialias: true,
          alpha: true,
          toneMapping: THREE.ACESFilmicToneMapping,
        }}
      >
        <Suspense fallback={null}>
          <Laboratory />
        </Suspense>
      </Canvas>
    </div>
  );
}