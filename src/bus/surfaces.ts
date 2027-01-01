// Measured anchors in each photographic sheet, in source pixels.
// Side edges and axle centres are independent because the two elevations
// can have different lengths. The stepwell belongs to the passenger side.
export type Side = {
  rear: number
  nose: number
  roof: number
  sill: number
  backAxle: number
  frontAxle: number
  axleY: number
  wheel: number
  rake: number
  tail: number
}
// Roof-to-sill scan lines follow the taper around the windscreen.
export type End = [y: number, left: number, right: number][]
export type Atlas = {
  width: number
  height: number
  driver: Side
  passenger: Side
  front: End
  rear: End
  roof: number
  classic?: boolean
}
const blue: Atlas = {
  width: 1200,
  height: 1311,
  roof: 0x266fc5,
  driver: {
    rear: 16,
    nose: 1183,
    roof: 24,
    sill: 351,
    backAxle: 312,
    frontAxle: 921,
    axleY: 338,
    wheel: 61,
    rake: 44,
    tail: 12,
  },
  passenger: {
    rear: 1185,
    nose: 20,
    roof: 413,
    sill: 740,
    backAxle: 858,
    frontAxle: 278,
    axleY: 728,
    wheel: 61,
    rake: 47,
    tail: 14,
  },
  front: [
    [805, 155, 481],
    [810, 129, 507],
    [824, 118, 516],
    [845, 112, 521],
    [913, 106, 527],
    [1030, 99, 534],
    [1146, 96, 538],
    [1238, 95, 537],
    [1249, 99, 535],
  ],
  rear: [
    [805, 743, 1012],
    [814, 694, 1072],
    [837, 675, 1094],
    [917, 664, 1106],
    [1030, 657, 1111],
    [1208, 650, 1117],
    [1249, 654, 1115],
  ],
}
const magenta: Atlas = {
  width: 1247,
  height: 1261,
  roof: 0xb04772,
  classic: true,
  driver: {
    rear: 16,
    nose: 1231,
    roof: 17,
    sill: 310,
    backAxle: 354,
    frontAxle: 980,
    axleY: 296,
    wheel: 60,
    rake: 47,
    tail: 13,
  },
  passenger: {
    rear: 1229,
    nose: 17,
    roof: 373,
    sill: 668,
    backAxle: 885,
    frontAxle: 254,
    axleY: 658,
    wheel: 59,
    rake: 55,
    tail: 14,
  },
  front: [
    [740, 187, 443],
    [746, 132, 503],
    [756, 109, 524],
    [785, 92, 546],
    [901, 76, 560],
    [1032, 69, 568],
    [1185, 69, 565],
    [1226, 75, 559],
  ],
  rear: [
    [740, 737, 1092],
    [746, 709, 1123],
    [761, 695, 1143],
    [795, 685, 1154],
    [910, 673, 1165],
    [1099, 668, 1171],
    [1209, 673, 1163],
  ],
}
const gold: Atlas = {
  width: 1217,
  height: 1292,
  roof: 0xffbb0a,
  driver: {
    rear: 21,
    nose: 1169,
    roof: 22,
    sill: 332,
    backAxle: 325,
    frontAxle: 876,
    axleY: 319,
    wheel: 60,
    rake: 48,
    tail: 19,
  },
  passenger: {
    rear: 1196,
    nose: 44,
    roof: 397,
    sill: 703,
    backAxle: 884,
    frontAxle: 302,
    axleY: 688,
    wheel: 58,
    rake: 38,
    tail: 18,
  },
  front: [
    [761, 195, 441],
    [766, 128, 502],
    [776, 113, 520],
    [811, 104, 529],
    [923, 92, 546],
    [1040, 82, 557],
    [1210, 82, 559],
    [1268, 86, 554],
  ],
  rear: [
    [762, 786, 1015],
    [768, 723, 1082],
    [786, 691, 1100],
    [849, 675, 1117],
    [961, 660, 1130],
    [1118, 651, 1134],
    [1247, 652, 1134],
  ],
}
export const sheets = [gold, blue, magenta]
