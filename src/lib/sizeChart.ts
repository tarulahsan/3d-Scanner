export type ShoeSize = {
  us: string;
  eu: string;
  uk: string;
};

export type SizeChart = {
  mm: number;
  size: ShoeSize;
}[];

const menSizeChart: SizeChart = [
  { mm: 248, size: { us: "6.5", eu: "39", uk: "6" } },
  { mm: 254, size: { us: "7", eu: "40", uk: "6.5" } },
  { mm: 257, size: { us: "7.5", eu: "40-41", uk: "7" } },
  { mm: 260, size: { us: "8", eu: "41", uk: "7.5" } },
  { mm: 267, size: { us: "8.5", eu: "41-42", uk: "8" } },
  { mm: 270, size: { us: "9", eu: "42", uk: "8.5" } },
  { mm: 273, size: { us: "9.5", eu: "42-43", uk: "9" } },
  { mm: 279, size: { us: "10", eu: "43", uk: "9.5" } },
  { mm: 283, size: { us: "10.5", eu: "43-44", uk: "10" } },
  { mm: 286, size: { us: "11", eu: "44", uk: "10.5" } },
];

const womenSizeChart: SizeChart = [
  { mm: 225, size: { us: "5.5", eu: "36", uk: "3.5" } },
  { mm: 230, size: { us: "6", eu: "36-37", uk: "4" } },
  { mm: 235, size: { us: "6.5", eu: "37", uk: "4.5" } },
  { mm: 238, size: { us: "7", eu: "37-38", uk: "5" } },
  { mm: 241, size: { us: "7.5", eu: "38", uk: "5.5" } },
  { mm: 245, size: { us: "8", eu: "38-39", uk: "6" } },
  { mm: 251, size: { us: "8.5", eu: "39", uk: "6.5" } },
  { mm: 254, size: { us: "9", eu: "39-40", uk: "7" } },
  { mm: 257, size: { us: "9.5", eu: "40", uk: "7.5" } },
  { mm: 260, size: { us: "10", eu: "40-41", uk: "8" } },
];

export const getShoeSize = (length: number, gender: "male" | "female"): ShoeSize | null => {
  const chart = gender === "male" ? menSizeChart : womenSizeChart;

  // Find the closest size, rounding up
  let bestFit: ShoeSize | null = null;
  for (const entry of chart) {
    if (length <= entry.mm) {
      bestFit = entry.size;
      break;
    }
  }

  // If the foot is larger than the largest size in the chart, return the largest size
  if (!bestFit && chart.length > 0) {
    return chart[chart.length - 1].size;
  }

  return bestFit;
};
