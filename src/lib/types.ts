export type WeeklyPost = {
  id: string; // handle:year:week
  handle: string;
  year: number; // ISO week year, e.g. 2026
  week: number; // 1-52
  caption?: string;
  createdAt: string; // ISO
  updatedAt: string; // ISO
};

export function postId(handle: string, year: number, week: number) {
  return `${handle}:${year}:${week}`;
}
