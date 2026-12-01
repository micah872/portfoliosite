// Two pools for each scene. Positions are source X, then landing X and Z in the auditorium.
// Each pool ends with its cone angle, light intensity, and color.
export const roomCues = {
  joi: {
    field: 'rain', rate: 1.10, rest: .18,
    pools: [[-3.3, -1.24, -4.62, .40, 38, 0x527cff], [.84, .82, 1.43, .17, 207, 0xe84baa]]
  },
  perks: {
    field: 'still', rate: 0, rest: .34,
    pools: [[2.64, 2.08, -4.65, .38, 28, 0x9788cd], [3.1, .56, 1.92, .17, 156, 0xdeb170]]
  },
  jujutsu: {
    field: 'rain', rate: .55, rest: .13,
    pools: [[-2.73, -2.41, -4.67, .41, 26, 0x5a72ab], [-1.55, -.54, .48, .16, 173, 0x727eff]]
  },
  titan: {
    field: 'shadow', rate: .65, rest: .15,
    pools: [[-2.70, -1.86, -4.30, .45, 35, 0xb58643], [-3.3, -.59, 1.56, .21, 186, 0xe4b366]]
  },
  vinland: {
    field: 'shadow', rate: .30, rest: .16,
    pools: [[2.85, 2.28, -4.73, .37, 28, 0x91795d], [2.1, .86, .64, .17, 172, 0xde9268]]
  },
  bebop: {
    field: 'stripes', rate: .69, rest: .17,
    pools: [[-1.26, -1.59, -4.62, .37, 30, 0x9dbfab], [1.65, .45, 1.34, .19, 180, 0xc3e7ce]]
  },
  swan: {
    field: 'spot', rate: .73, rest: .16,
    pools: [[-2.30, -1.52, -4.45, .41, 38, 0xd8c2cc], [1.2, .23, 2.32, .20, 222, 0xe1cbdd]]
  },
  gatsby: {
    field: 'water', rate: .68, rest: .13,
    pools: [[3.40, 2.20, -4.82, .36, 26, 0x39c9a8], [2.78, .24, 1.42, .16, 173, 0x439ab2]]
  },
  kubo: {
    field: 'water', rate: 1, rest: .24,
    pools: [[-2.48, -1.88, -4.90, .48, 35, 0xffa94c], [-2.48, -.03, 1.86, .177, 312, 0xffa94c]]
  },
  lost: {
    field: 'bokeh', rate: 1.25, rest: .19,
    pools: [[-2.72, -2.35, -4.52, .48, 39, 0x6ca8ff], [1.65, .49, 1.04, .19, 211, 0xc788ec]]
  },
  didi: {
    field: 'stripes', rate: 1.20, rest: .14,
    pools: [[-1.50, -1.46, -4.70, .36, 24, 0x92b3a0], [.30, .13, 1.24, .17, 207, 0xd8a874]]
  },
  silent: {
    field: 'bokeh', rate: .62, rest: .17,
    pools: [[-2.03, -1.57, -4.55, .47, 33, 0x9ceded], [1.40, .37, 1.58, .19, 186, 0xffe3bb]]
  },
  everything: {
    field: 'stripes', rate: 1.76, rest: .17,
    pools: [[-2.9, -1.25, -4.64, .42, 26, 0xc4b06d], [2.15, .32, 1.42, .20, 207, 0xfe925f]]
  },
  entergalactic: {
    field: 'bokeh', rate: .91, rest: .21,
    pools: [[-2.82, -1.96, -4.58, .48, 39, 0xc360ef], [1.6, .39, 1.60, .20, 221, 0xd37ef5]]
  }
};

export const roomFields = { still: 0, water: 1, rain: 2, stripes: 3, shadow: 4, spot: 5, bokeh: 6 };
