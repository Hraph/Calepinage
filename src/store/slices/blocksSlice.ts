import { DEFAULT_BLOCKS, DEFAULT_SEQ } from '../../domain/form';
import type { Block } from '../../types/engine';
import { commit } from '../history';
import type { StoreSet, StoreGet } from '../../types/plan';

export const blocksSlice = (set: StoreSet, _get: StoreGet) => ({
  blocks: DEFAULT_BLOCKS,
  seq: DEFAULT_SEQ,

  addBlock: (patch?: Partial<Block>) =>
    set((s) =>
      commit(s, {
        blocks: [
          ...s.blocks,
          { id: s.seq, x: 0, y: 0, w: 800, h: 800, nm: 'Obstacle ' + s.seq, ...patch },
        ],
        seq: s.seq + 1,
      }),
    ),

  updateBlock: (id: number, patch: Partial<Block>) =>
    set((s) =>
      commit(
        s,
        { blocks: s.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)) },
        `block:${id}`,
      ),
    ),

  removeBlock: (id: number) => set((s) => commit(s, { blocks: s.blocks.filter((b) => b.id !== id) })),
});
