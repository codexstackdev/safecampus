export type CampusPart = {
  cx: number;
  cy: number;
  w: number;
  h: number;
  rot?: number;
};

export type CampusBuilding = {
  id: number;
  name: string;
  function: string;
  floors: number;
  status: "existing" | "proposed" | "construction";
  parts: CampusPart[];
};

export const MAP_ORIGIN = { x: 1385, y: 825 }; 
export const MAP_SCALE = 0.1;
export const FLOOR_HEIGHT = 1.6;

export const toWorld = (px: number, py: number): [number, number] => [
  (px - MAP_ORIGIN.x) * MAP_SCALE,
  (py - MAP_ORIGIN.y) * MAP_SCALE,
];

type Row = [
  id: number,
  name: string,
  fn: string,
  floors: number,
  parts: CampusPart[],
];

const UNDER_CONSTRUCTION = [17, 18, 20];

const rows: Row[] = [
  [1, "Administration Building", "Offices", 2, [{ cx: 880, cy: 716, w: 60, h: 50 }]],
  [2, "LSAB Building", "Offices & Lecture Rm.", 2, [{ cx: 1060, cy: 397, w: 440, h: 42 }]],
  [3, "Proposed MRF Building", "Waste Segregation", 1, [{ cx: 2012, cy: 432, w: 45, h: 75 }]],
  [4, "Sipaktakraw Court", "Sport Activity", 0.6, [{ cx: 1612, cy: 457, w: 90, h: 40 }]],
  [5, "Basketball & Volleyball Court", "Sport Activity", 0.6, [{ cx: 1720, cy: 493, w: 105, h: 110 }]],
  [6, "Proposed PPDM Workshop with Storage Area", "Sport Activity", 2, [{ cx: 1943, cy: 396, w: 50, h: 130 }]],
  [7, "Proposed 2-Storey T.E.B. Annex", "Lecture Room", 2, [{ cx: 1848, cy: 548, w: 150, h: 60, rot: -41 }]],
  [8, "Teachers Education Building", "Lecture Room", 3, [{ cx: 1700, cy: 612, w: 100, h: 50 }]],
  [9, "Ceramics Building", "Shop, Lecture Room", 1, [{ cx: 1570, cy: 778, w: 40, h: 45 }]],
  [10, "Proposed 5-Storey Library", "Study Area", 5, [{ cx: 1402, cy: 810, w: 235, h: 50 }]],
  [11, "Machine Shop Building", "Shop, Lecture Room", 2, [{ cx: 1378, cy: 895, w: 185, h: 50 }]],
  [12, "Proposed 2-Storey Executive House (Renewable Energy Concept)", "President Cottage", 2, [{ cx: 1475, cy: 975, w: 50, h: 45 }]],
  [13, "Water Tank", "Reservoir, Water Source", 2.5, [{ cx: 1317, cy: 982, w: 24, h: 24 }]],
  [14, "Hometel", "Visitors Quarter", 2, [{ cx: 1368, cy: 1030, w: 125, h: 40 }]],
  [15, "Proposed 2-Storey University Female Dormitory", "Student Quarter", 2, [{ cx: 1370, cy: 1110, w: 100, h: 50 }]],
  [16, "School Garage", "Parking Area", 1, [{ cx: 1227, cy: 1115, w: 70, h: 50 }]],
  [17, "Proposed Research Fab. Lab. & Lecture Room with New Meal Station Area", "Academic Building", 3, [{ cx: 1189, cy: 914, w: 72, h: 152 }]],
  [18, "Proposed 3-Storey Foods Kitchen & Hospitality Management Laboratory Bldg.", "Academic Building", 3, [{ cx: 1076, cy: 814, w: 297, h: 48 }]],
  [19, "Existing Automotive & RAC Building", "Academic Building", 1.5, [{ cx: 1058, cy: 900, w: 148, h: 48 }]],
  [20, "Proposed Civil Engineering & Food Tech. Building with Laboratory & Lecture Rooms", "Academic Building", 3, [{ cx: 1080, cy: 1015, w: 290, h: 46 }]],
  [21, "Proposed Supply & Property Management Bldg.", "Offices & Mat. Sto.", 2, [{ cx: 1107, cy: 1128, w: 75, h: 62 }]],
  [22, "College Gym / Multi-Purpose Building", "Sports Activity", 2.5, [{ cx: 965, cy: 1143, w: 200, h: 90 }]],
  [23, "Student Center", "Lecture Room", 2, [{ cx: 870, cy: 1252, w: 150, h: 55 }]],
  [24, "Alumni Building", "Offices", 2, [{ cx: 772, cy: 1305, w: 40, h: 45 }]],
  [25, "Water Refilling Station", "Reservoir, Water Source", 1, [{ cx: 748, cy: 982, w: 35, h: 35 }]],
  [26, "Entrance Gate", "Entrance & Exit", 1, [{ cx: 722, cy: 913, w: 30, h: 25 }]],
  [27, "3-Storey Engineering and Technology Building", "Lecture Room", 3, [{ cx: 885, cy: 925, w: 55, h: 110 }]],
  [28, "Techno Bazaar", "Shop", 1, [{ cx: 733, cy: 812, w: 35, h: 55 }]],
  [29, "College Parking Space", "Parking Area", 0.25, [{ cx: 784, cy: 812, w: 62, h: 110 }]],
  [30, "Power House", "Electric Source", 1, [{ cx: 742, cy: 622, w: 60, h: 28 }]],
  [31, "Proposed 5-Storey Hotel & Admin Building", "Shop, Student Quarter", 5, [{ cx: 738, cy: 505, w: 80, h: 185 }]],
  [32, "COA and Research & Extension Office", "Offices", 1, [{ cx: 738, cy: 372, w: 80, h: 45 }]],
  [33, "Service Area for Registrar & Cashier's Office", "Offices", 1, [{ cx: 913, cy: 750, w: 35, h: 35 }]],
  [
    34,
    "4-Storey LSAB-Annex Termination Phase with Elevator",
    "Lecture Room",
    4,
    [
      { cx: 1435, cy: 397, w: 310, h: 42 },
      { cx: 1240, cy: 445, w: 90, h: 45 },
    ],
  ],
  [35, "ROTC Office", "Office", 1, [{ cx: 1540, cy: 822, w: 30, h: 40 }]],
  [36, "Students University Park with 4 Rentable Food Stalls with Mini Chapel", "Student Park", 0.3, [{ cx: 790, cy: 1160, w: 110, h: 105 }]],
  [37, "Proposed 4-Storey University Boys' Dormitory", "Student Quarter", 4, [{ cx: 1540, cy: 905, w: 95, h: 50, rot: 110 }]],
  [38, "Proposed STP Facility Area", "—", 0.6, [{ cx: 1042, cy: 980, w: 30, h: 25 }]],
  [39, "Oval", "Sport Activity", 0, []],
  [
    40,
    "Proposed Bus Garage",
    "Parking Area",
    0.3,
    [
      { cx: 1117, cy: 322, w: 160, h: 22 },
      { cx: 1365, cy: 320, w: 160, h: 22 },
    ],
  ],
  [41, "Adult Education Training Center", "Training Center", 2, [{ cx: 1730, cy: 343, w: 118, h: 62 }]],
  [42, "3-Storey Male Dorm", "Student Quarter", 3, [{ cx: 1875, cy: 395, w: 55, h: 125 }]],
  [43, "Proposed 2-Storey Supply & Property Storage", "Offices & Mat. Sto.", 2, [{ cx: 1215, cy: 1175, w: 110, h: 48 }]],
  [44, "Proposed 2-Storey Supply & Property Office Extension", "Material Storage", 2, [{ cx: 1105, cy: 1188, w: 80, h: 50 }]],
  [45, "Proposed Bus Garage", "Parking Area", 0.3, [{ cx: 796, cy: 1025, w: 55, h: 50 }]],
];

export const CAMPUS_BUILDINGS: CampusBuilding[] = rows.map(
  ([id, name, fn, floors, parts]) => ({
    id,
    name,
    function: fn,
    floors,
    parts,
    status: UNDER_CONSTRUCTION.includes(id)
      ? "construction"
      : name.toLowerCase().includes("proposed")
        ? "proposed"
        : "existing",
  }),
);

export const OVAL = { cx: 1270, cy: 620, rx: 320, ry: 130 };

export const ASSEMBLY_POINTS = [
  { id: "A", cx: 790, cy: 1083, color: "#dc2626" },
  { id: "B", cx: 770, cy: 705, color: "#2563eb" },
  { id: "C", cx: 1275, cy: 530, color: "#16a34a" },
  { id: "D", cx: 1275, cy: 705, color: "#9333ea" },
  { id: "E", cx: 1683, cy: 525, color: "#14b8a6" },
];

export const buildingById = (id?: number | null) =>
  CAMPUS_BUILDINGS.find((building) => building.id === id);

export const guessBuildingId = (text?: string | null): number | null => {
  const value = (text ?? "").toLowerCase();
  if (value.length < 3) return null;
  const hit = CAMPUS_BUILDINGS.find((building) => {
    const short = building.name
      .toLowerCase()
      .replace(/^(proposed|existing)\s+/, "");
    return value.includes(short) || (value.length >= 5 && short.includes(value));
  });
  return hit?.id ?? null;
};

export const buildingHeight = (building: CampusBuilding) =>
  Math.max(building.floors * FLOOR_HEIGHT, 0.25);

export const buildingCenter = (building: CampusBuilding): [number, number] => {
  if (building.parts.length === 0) return toWorld(OVAL.cx, OVAL.cy);
  const sum = building.parts.reduce(
    (acc, part) => ({ x: acc.x + part.cx, y: acc.y + part.cy }),
    { x: 0, y: 0 },
  );
  return toWorld(sum.x / building.parts.length, sum.y / building.parts.length);
};