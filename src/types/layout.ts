/** A block projected into the (u, v) laying frame. */
export interface ProjectedBlock {
  u0: number;
  u1: number;
  v0: number;
  v1: number;
}

/** Wall crossings at a row's v0 and v1 borders, for bevel-angle detection. */
export interface RowEnds {
  ends0: number[];
  ends1: number[];
}
