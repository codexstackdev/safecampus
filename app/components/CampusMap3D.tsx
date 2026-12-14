// FILE PATH: app/components/CampusMap3D.tsx
"use client";

import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Edges, Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { useTheme } from "next-themes";
import {
  ASSEMBLY_POINTS,
  CAMPUS_BUILDINGS,
  MAP_SCALE,
  OVAL,
  buildingById,
  buildingCenter,
  buildingHeight,
  toWorld,
  type CampusBuilding,
} from "@/lib/campus";

export type MapIncident = {
  _id: string;
  id: string;
  category: string;
  location: string;
  status: "Reported" | "Acknowledged" | "Responding" | "Resolved";
  buildingId?: number | null;
};

type Props = {
  incidents: MapIncident[];
  selectedIncidentId?: string;
  selectedBuildingId?: number | null;
  resetKey?: number; // change this number to send the camera back home
  focusBuildingId?: number | null; // fly the camera to this building...
  focusKey?: number; // ...whenever this number changes
  onSelectIncident?: (incidentId: string) => void;
  onSelectBuilding?: (buildingId: number) => void;
};

const palettes = {
  light: {
    bg: "#e8eeeb",
    ground: "#d6e0da",
    track: "#c4876a",
    infield: "#a8c99a",
    existing: "#8da197",
    proposed: "#c3d0c8",
    construction: "#3d6a55",
    edge: "#4b5b53",
    chip: "#ffffff",
    chipText: "#1f2937",
    hover: "#f59e0b",
    select: "#2563eb",
  },
  dark: {
    bg: "#0f1715",
    ground: "#17231f",
    track: "#7a4f3b",
    infield: "#2f4a2f",
    existing: "#53695f",
    proposed: "#33443c",
    construction: "#2e5a47",
    edge: "#9db1a7",
    chip: "#1b2723",
    chipText: "#e5e7eb",
    hover: "#fbbf24",
    select: "#60a5fa",
  },
};
type Palette = typeof palettes.light;

const statusColor: Record<MapIncident["status"], string> = {
  Reported: "#ef4444",
  Acknowledged: "#f59e0b",
  Responding: "#3b82f6",
  Resolved: "#22c55e",
};

// rounded "running track" outline
function stadium(w: number, h: number) {
  const r = h / 2;
  const hw = w / 2 - r;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -r);
  shape.lineTo(hw, -r);
  shape.absarc(hw, 0, r, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(-hw, r);
  shape.absarc(-hw, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  shape.closePath();
  return shape;
}

function Oval({ palette }: { palette: Palette }) {
  const [x, z] = toWorld(OVAL.cx, OVAL.cy);
  const w = OVAL.rx * 2 * MAP_SCALE;
  const h = OVAL.ry * 2 * MAP_SCALE;
  const outer = useMemo(() => stadium(w, h), [w, h]);
  const inner = useMemo(() => stadium(w - 9, h - 9), [w, h]);
  return (
    <group position={[x, 0, z]} rotation-x={-Math.PI / 2}>
      <mesh position={[0, 0, 0.03]}>
        <shapeGeometry args={[outer]} />
        <meshStandardMaterial color={palette.track} />
      </mesh>
      <mesh position={[0, 0, 0.06]}>
        <shapeGeometry args={[inner]} />
        <meshStandardMaterial color={palette.infield} />
      </mesh>
    </group>
  );
}

function AssemblyPoints({ palette }: { palette: Palette }) {
  return (
    <>
      {ASSEMBLY_POINTS.map((point) => {
        const [x, z] = toWorld(point.cx, point.cy);
        return (
          <group key={point.id} position={[x, 0.12, z]}>
            <mesh rotation-x={-Math.PI / 2}>
              <ringGeometry args={[3.4, 4.3, 48]} />
              <meshBasicMaterial color={point.color} side={THREE.DoubleSide} />
            </mesh>
            <mesh rotation-x={-Math.PI / 2}>
              <circleGeometry args={[3.4, 48]} />
              <meshBasicMaterial
                color={point.color}
                transparent
                opacity={0.2}
                side={THREE.DoubleSide}
              />
            </mesh>
            <Html
              center
              position={[0, 0.4, 0]}
              zIndexRange={[10, 0]}
              style={{ pointerEvents: "none" }}
            >
              <span
                title={`Assembly point ${point.id}`}
                style={{
                  display: "grid",
                  placeItems: "center",
                  width: 22,
                  height: 22,
                  borderRadius: 999,
                  background: point.color,
                  color: "#fff",
                  fontSize: 12,
                  fontWeight: 800,
                  boxShadow: `0 0 0 2px ${palette.chip}`,
                }}
              >
                {point.id}
              </span>
            </Html>
          </group>
        );
      })}
    </>
  );
}

function Building({
  building,
  palette,
  hovered,
  selected,
  onHover,
  onSelect,
}: {
  building: CampusBuilding;
  palette: Palette;
  hovered: boolean;
  selected: boolean;
  onHover: (id: number | null) => void;
  onSelect: (id: number) => void;
}) {
  const height = buildingHeight(building);
  const base =
    building.status === "construction"
      ? palette.construction
      : building.status === "proposed"
        ? palette.proposed
        : palette.existing;
  const color = selected ? palette.select : hovered ? palette.hover : base;

  return (
    <group>
      {building.parts.map((part, index) => {
        const [x, z] = toWorld(part.cx, part.cy);
        return (
          <mesh
            key={index}
            position={[x, height / 2, z]}
            rotation={[0, (-(part.rot ?? 0) * Math.PI) / 180, 0]}
            onPointerOver={(event) => {
              event.stopPropagation();
              onHover(building.id);
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              onHover(null);
              document.body.style.cursor = "auto";
            }}
            onClick={(event) => {
              event.stopPropagation();
              onSelect(building.id);
            }}
          >
            <boxGeometry
              args={[part.w * MAP_SCALE, height, part.h * MAP_SCALE]}
            />
            <meshStandardMaterial
              color={color}
              roughness={0.85}
              transparent={building.status === "proposed"}
              opacity={building.status === "proposed" ? 0.8 : 1}
            />
            <Edges color={palette.edge} />
          </mesh>
        );
      })}
    </group>
  );
}

function Pin({
  position,
  color,
  selected,
  onClick,
}: {
  position: [number, number, number];
  color: string;
  selected: boolean;
  onClick: () => void;
}) {
  const ring = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const mesh = ring.current;
    if (!mesh) return;
    const t = (clock.getElapsedTime() % 1.6) / 1.6;
    mesh.scale.setScalar(1 + t * 2.4);
    (mesh.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - t);
  });

  return (
    <group
      position={position}
      scale={selected ? 1.35 : 1}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      onPointerOver={() => (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "auto")}
    >
      <mesh ref={ring} rotation-x={-Math.PI / 2} position={[0, 0.15, 0]}>
        <ringGeometry args={[1.6, 2.1, 40]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.5}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, 1.4, 0]} rotation-x={Math.PI}>
        <coneGeometry args={[0.9, 2.6, 20]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.4} />
      </mesh>
      <mesh position={[0, 3.3, 0]}>
        <sphereGeometry args={[1.25, 24, 24]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5} />
      </mesh>
    </group>
  );
}

function Controls({
  resetKey,
  focusKey,
  focusTarget,
}: {
  resetKey: number;
  focusKey: number;
  focusTarget: [number, number] | null;
}) {
  const ref = useRef<ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((state) => state.camera);
  const goal = useRef<{ target: THREE.Vector3; position: THREE.Vector3 } | null>(
    null,
  );
  const latestTarget = useRef(focusTarget);

  useEffect(() => {
    latestTarget.current = focusTarget;
  });

  useEffect(() => {
    if (resetKey > 0) {
      goal.current = null;
      ref.current?.reset();
    }
  }, [resetKey]);

  useEffect(() => {
    const target = latestTarget.current;
    if (focusKey === 0 || !target) return;
    goal.current = {
      target: new THREE.Vector3(target[0], 0, target[1]),
      position: new THREE.Vector3(target[0], 42, target[1] + 36),
    };
  }, [focusKey]);

  // glide toward the goal, then let the user take over again
  useFrame((_, delta) => {
    const g = goal.current;
    const controls = ref.current;
    if (!g || !controls) return;
    const k = 1 - Math.exp(-delta * 4);
    controls.target.lerp(g.target, k);
    camera.position.lerp(g.position, k);
    controls.update();
    if (
      camera.position.distanceTo(g.position) < 0.3 &&
      controls.target.distanceTo(g.target) < 0.1
    )
      goal.current = null;
  });

  return (
    <OrbitControls
      ref={ref}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={25}
      maxDistance={190}
      maxPolarAngle={Math.PI / 2.1}
    />
  );
}

function Scene({
  incidents,
  selectedIncidentId,
  selectedBuildingId,
  resetKey = 0,
  focusBuildingId = null,
  focusKey = 0,
  onSelectIncident,
  onSelectBuilding,
}: Props) {
  const { resolvedTheme } = useTheme();
  const palette = palettes[resolvedTheme === "dark" ? "dark" : "light"];
  const [hoveredId, setHoveredId] = useState<number | null>(null);

  // one pin per incident, spread out when several share a building
  const pins = useMemo(() => {
    const groups = new Map<number, MapIncident[]>();
    incidents.forEach((incident) => {
      if (!incident.buildingId) return;
      groups.set(incident.buildingId, [
        ...(groups.get(incident.buildingId) ?? []),
        incident,
      ]);
    });
    const result: {
      incident: MapIncident;
      position: [number, number, number];
    }[] = [];
    groups.forEach((list, id) => {
      const building = buildingById(id);
      if (!building) return;
      const [cx, cz] = buildingCenter(building);
      const top = buildingHeight(building);
      list.forEach((incident, index) => {
        const angle = (index / list.length) * Math.PI * 2;
        const radius = list.length > 1 ? 3 : 0;
        result.push({
          incident,
          position: [
            cx + Math.cos(angle) * radius,
            top,
            cz + Math.sin(angle) * radius,
          ],
        });
      });
    });
    return result;
  }, [incidents]);

  const hovered = hoveredId ? buildingById(hoveredId) : undefined;
  const focusBuilding = focusBuildingId ? buildingById(focusBuildingId) : undefined;
  const focusTarget = focusBuilding ? buildingCenter(focusBuilding) : null;

  return (
    <>
      <color attach="background" args={[palette.bg]} />
      <ambientLight intensity={0.9} />
      <directionalLight position={[40, 90, 30]} intensity={1.5} />

      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, 0]}>
        <planeGeometry args={[150, 118]} />
        <meshStandardMaterial color={palette.ground} />
      </mesh>

      <Oval palette={palette} />
      <AssemblyPoints palette={palette} />

      {CAMPUS_BUILDINGS.map((building) => (
        <Building
          key={building.id}
          building={building}
          palette={palette}
          hovered={hoveredId === building.id}
          selected={selectedBuildingId === building.id}
          onHover={setHoveredId}
          onSelect={(id) => onSelectBuilding?.(id)}
        />
      ))}

      {/* building numbers, same as the numbers on the printed plan */}
      {CAMPUS_BUILDINGS.map((building) => {
        const [x, z] = buildingCenter(building);
        return (
          <Html
            key={`n-${building.id}`}
            center
            position={[x, buildingHeight(building) + 0.8, z]}
            zIndexRange={[10, 0]}
            style={{ pointerEvents: "none" }}
          >
            <span
              style={{
                display: "grid",
                placeItems: "center",
                minWidth: 16,
                height: 16,
                padding: "0 3px",
                borderRadius: 999,
                background: palette.chip,
                color: palette.chipText,
                fontSize: 9,
                fontWeight: 700,
                border: `1px solid ${palette.edge}`,
              }}
            >
              {building.id}
            </span>
          </Html>
        );
      })}

      {pins.map(({ incident, position }) => (
        <Pin
          key={incident._id}
          position={position}
          color={statusColor[incident.status]}
          selected={selectedIncidentId === incident._id}
          onClick={() => onSelectIncident?.(incident._id)}
        />
      ))}

      {hovered && (
        <Html
          position={[
            buildingCenter(hovered)[0],
            buildingHeight(hovered) + 3.5,
            buildingCenter(hovered)[1],
          ]}
          center
          zIndexRange={[12, 0]}
          style={{ pointerEvents: "none" }}
        >
          <div
            style={{
              whiteSpace: "nowrap",
              maxWidth: 260,
              padding: "6px 10px",
              borderRadius: 8,
              background: palette.chip,
              color: palette.chipText,
              border: `1px solid ${palette.edge}`,
              fontSize: 11,
              boxShadow: "0 4px 14px rgba(0,0,0,.25)",
            }}
          >
            <strong>
              {hovered.id}. {hovered.name.length > 38 ? `${hovered.name.slice(0, 38)}…` : hovered.name}
            </strong>
            <div style={{ opacity: 0.7, marginTop: 2 }}>{hovered.function}</div>
          </div>
        </Html>
      )}

      <Controls
        resetKey={resetKey}
        focusKey={focusKey}
        focusTarget={focusTarget}
      />
    </>
  );
}

export default function CampusMap3D(props: Props) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 105, 95], fov: 38, near: 1, far: 600 }}
      onPointerMissed={() => (document.body.style.cursor = "auto")}
    >
      <Scene {...props} />
    </Canvas>
  );
}