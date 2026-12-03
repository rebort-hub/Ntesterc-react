export type AccessMode = 'frontend' | 'backend' | 'mixed';

const mode = (import.meta.env.VITE_ACCESS_MODE || 'backend').trim() as AccessMode;

export const accessMode: AccessMode = mode;

export const isFrontendMode = () => accessMode === 'frontend';
export const isBackendMode = () => accessMode === 'backend';
export const isMixedMode = () => accessMode === 'mixed';
