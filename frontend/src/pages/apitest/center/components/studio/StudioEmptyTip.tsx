import type { ReactNode } from 'react'

export default function StudioEmptyTip({ children }: { children: ReactNode }) {
  return <div className="studio-empty-tip">{children}</div>
}
