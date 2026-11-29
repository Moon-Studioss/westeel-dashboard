/** Grey placeholder blocks that pulse softly while a page's data loads (solid colours, no shimmer gradient). */
const bone = "skeleton rounded-2xl";

export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className="space-y-2">
        <div className={`${bone} h-8 w-56`} />
        <div className={`${bone} h-4 w-40 rounded-lg`} />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={`${bone} h-24`} />
        ))}
      </div>
      <div className="glass-panel rounded-3xl p-5 space-y-4">
        <div className={`${bone} h-5 w-48 rounded-lg`} />
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={`${bone} h-10 rounded-xl`} />
        ))}
      </div>
    </div>
  );
}

/** Whole dashboard frame (logo, tabs, icon rail, page) while the layout checks who is signed in. */
export function ShellSkeleton() {
  return (
    <div className="h-dvh overflow-hidden glass-canvas flex flex-col" aria-busy="true" aria-label="Loading">
      <div className="h-16 md:h-[76px] shrink-0 flex items-center gap-3 px-3 md:px-5">
        <div className={`${bone} h-10 md:h-11 w-32 rounded-full`} />
        <div className="hidden md:flex flex-1 justify-center">
          <div className={`${bone} h-11 w-80 rounded-full`} />
        </div>
        <div className={`${bone} ml-auto h-10 w-28 rounded-full`} />
      </div>
      <div className="flex-1 min-h-0 flex gap-6 px-3 md:px-5">
        <div className="hidden md:flex flex-col gap-3">
          <div className={`${bone} w-[50px] h-24 rounded-full`} />
          <div className={`${bone} w-[50px] h-56 rounded-full`} />
        </div>
        <div className="flex-1 min-w-0">
          <PageSkeleton />
        </div>
      </div>
    </div>
  );
}
