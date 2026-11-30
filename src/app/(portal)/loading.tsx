export default function PortalLoading() {
  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Header & Breadcrumb Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-3 border-b border-slate-100">
        <div className="space-y-2">
          <div className="h-4 w-24 bg-slate-200/70 rounded-md animate-pulse" />
          <div className="h-7 w-48 bg-slate-200/90 rounded-lg animate-pulse" />
        </div>
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-28 bg-slate-200/70 rounded-xl animate-pulse" />
          <div className="h-9 w-32 bg-slate-200/80 rounded-xl animate-pulse" />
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
              <div className="h-3.5 w-20 bg-slate-200/80 rounded animate-pulse" />
              <div className="h-7 w-7 rounded-xl bg-slate-100 animate-pulse" />
            </div>
            <div className="h-7 w-24 bg-slate-200/90 rounded-md animate-pulse" />
            <div className="h-3 w-16 bg-slate-100 rounded animate-pulse" />
          </div>
        ))}
      </div>

      {/* Adaptive Main Content Card (Universal layout to eliminate CLS) */}
      <div className="rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="space-y-1.5">
            <div className="h-5 w-44 bg-slate-200/90 rounded animate-pulse" />
            <div className="h-3.5 w-64 bg-slate-100 rounded animate-pulse" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-8 w-20 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-8 w-24 bg-slate-100 rounded-lg animate-pulse" />
          </div>
        </div>

        {/* Shimmer Rows / Table Skeleton */}
        <div className="space-y-3 pt-1">
          {[...Array(5)].map((_, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50/70 border border-slate-100"
            >
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-slate-200/80 animate-pulse" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-32 bg-slate-200/90 rounded animate-pulse" />
                  <div className="h-2.5 w-24 bg-slate-200/60 rounded animate-pulse" />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-6 w-16 bg-slate-200/70 rounded-full animate-pulse" />
                <div className="h-4 w-12 bg-slate-200/50 rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
