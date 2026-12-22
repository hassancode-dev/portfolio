import type { RoomFactory } from "../types";
import { arena } from "./arena";
import { cairn } from "./cairn";
import { core } from "./core";
import { court } from "./court";
import { drive } from "./drive";
import { friday } from "./friday";
import { hall } from "./hall";
import { nova } from "./nova";
import { samples } from "./samples";

export const rooms = { hall, cairn, samples, friday, nova, drive, court, arena, core } satisfies Record<string, RoomFactory>;

export type RoomName = keyof typeof rooms;
