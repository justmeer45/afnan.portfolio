/** The stage and the island's geometry, in stage px (540px stage width, scaled to fit) */
export const STAGE = 540;
/** The open island's content box (the inner panel), and its left edge on the stage */
export const PW = 510;
export const PH = 356;
export const OX = 15;
/** The closed pill: width, height, corner radius; the open island's corner radius */
export const PILL_W = 210;
export const PILL_H = 36;
export const PILL_R = 18;
export const OPEN_R = 34;
/** The never-smaller-than height while the island springs (the spring overshoots below the pill) */
export const MIN_H = 30;
/** The platter's centre in the panel, and a full-size record's diameter */
export const P: readonly [number, number] = [146, 197];
export const RD = 256;
/** A queue row's top for slot p (0 = playing, on top), and its thumbnail's centre */
export const rowY = (p: number) => 52 + p * 58;
export const thumbC = (p: number): [number, number] => [316, rowY(p) + 27];
/** A thumbnail's diameter, a lifted (dragged) record's diameter, the pill's record diameter */
export const THUMB = 40;
export const LIFTED = 124;
export const PILL_REC = 24;
/** The visible slot of a record swiped sideways: from x 8 to x 282 of the panel */
export const SLOT_L = 8;
export const SLOT_R = 282;
/** The tonearm's pivot in the panel, and its lift in degrees */
export const ARM_PIVOT: readonly [number, number] = [272, 72];
export const ARM_LIFT = 16;
/** The drop-target ring's radius and its pulse */
export const RING_R = 134;
export const RING_PULSE = 4;
