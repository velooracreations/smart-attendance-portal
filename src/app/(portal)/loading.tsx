export default function PortalLoading() {
  return (
    <div
      className="space-y-6 animate-pulse"
      aria-busy="true"
      aria-label="Loading page content"
    >
      {/* Top Header & Breadcrumb Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-3 border-b border-slate-100">
        <div className="space-y-2">
          <div className="h-4 w-28 bg-slate-200/90 rounded-md" />
          <div className="h-7 w-52 bg-slate-200/90 rounded-lg" />
        </div>
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-28 bg-slate-200/80 rounded-xl" />
          <div className="h-9 w-32 bg-slate-200/80 rounded-xl" />
        </div>
      </div>

      {/* 4-Card KPI Stat Grid Skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-3 relative overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-20 bg-slate-200/80 rounded" />
              <div className="h-7 w-7 rounded-xl bg-slate-100" />
            </div>
            <div className="h-7 w-24 bg-slate-200/90 rounded-md" />
            <div className="h-3 w-16 bg-slate-100 rounded" />
          </div>
        ))}
      </div>

      {/* Adaptive Main Content Card (Universal layout to eliminate CLS) */}
      <div className="rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="space-y-1.5">
            <div className="h-5 w-44 bg-slate-200/90 rounded" />
            <div className="h-3.5 w-64 bg-slate-200/70 rounded" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-8 w-20 bg-slate-100 rounded-lg" />
            <div className="h-8 w-24 bg-slate-100 rounded-lg" />
          </div>
        </div>

        {/* Shimmer Rows / Table Skeleton */}
        <div className="space-y-3 pt-1">
          {[...Array(5)].map((_, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200/60"
            >
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-slate-200/90" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-32 bg-slate-200/90 rounded" />
                  <div className="h-2.5 w-24 bg-slate-200/70 rounded" />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-6 w-16 bg-slate-200/80 rounded-full" />
                <div className="h-4 w-12 bg-slate-200/60 rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
