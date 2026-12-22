export const EQUIPMENT = {
  stove: "Stove", oven: "Oven", microwave: "Microwave", rice_cooker: "Rice cooker", air_fryer: "Air fryer", pressure_cooker: "Pressure cooker", slow_cooker: "Slow cooker",
  wok: "Wok", grill: "Grill", steamer: "Steamer", blender: "Blender", food_processor: "Food processor", mortar: "Mortar and pestle",
} as const;
export type Equipment = keyof typeof EQUIPMENT;
export const EQUIPMENT_KEYS = Object.keys(EQUIPMENT) as [Equipment, ...Equipment[]];
