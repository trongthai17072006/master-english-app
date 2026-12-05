import React from 'react';

interface SkeletonProps {
  label?: string;
}

/**
 * Newspaper-toned Skeleton Loader (#F4EFE6 paper & #EAE2D1 warm bone blocks)
 * Eliminates blank screens and layout shift while lazy modules or datasets load.
 */
export const EditorialPageSkeleton: React.FC<SkeletonProps> = () => {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="w-full min-h-[60vh] bg-[#F4EFE6] p-4 sm:p-7 space-y-5"
    >
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="border border-[#1C1917]/20 bg-[#F4EFE6] p-4 space-y-2.5">
          <div className="h-3.5 w-44 editorial-skeleton-block" />
          <div className="h-9 w-full editorial-skeleton-block" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 aspect-[16/7] min-h-[220px] border border-[#1C1917]/20 bg-[#F4EFE6] p-6 flex flex-col justify-center space-y-3">
            <div className="h-4 w-36 editorial-skeleton-block" />
            <div className="h-9 w-3/4 editorial-skeleton-block" />
            <div className="h-4 w-1/2 editorial-skeleton-block" />
            <div className="h-10 w-48 editorial-skeleton-block mt-1" />
          </div>
          <div className="lg:col-span-4 min-h-[220px] border border-[#1C1917]/20 bg-[#F4EFE6] p-5 flex flex-col justify-between">
            <div className="h-4 w-32 editorial-skeleton-block" />
            <div className="w-24 h-24 rounded-full mx-auto editorial-skeleton-block" />
            <div className="h-3.5 w-full editorial-skeleton-block" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 border border-[#1C1917]/20 bg-[#F4EFE6] p-4 space-y-2.5"
            >
              <div className="h-3.5 w-20 editorial-skeleton-block" />
              <div className="h-6 w-3/4 editorial-skeleton-block" />
              <div className="h-3 w-1/2 editorial-skeleton-block" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const EditorialModuleSkeleton: React.FC<SkeletonProps> = () => {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="w-full min-h-[380px] bg-[#F4EFE6] border border-[#1C1917]/20 p-5 space-y-4"
    >
      <div className="aspect-[16/5] min-h-[180px] w-full border border-[#1C1917]/15 bg-[#F4EFE6] p-5 flex flex-col justify-center space-y-3">
        <div className="h-3.5 w-36 editorial-skeleton-block" />
        <div className="h-8 w-72 max-w-full editorial-skeleton-block" />
        <div className="h-4 w-56 max-w-full editorial-skeleton-block" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="h-40 border border-[#1C1917]/15 bg-[#F4EFE6] p-4 space-y-3">
          <div className="h-5 w-40 editorial-skeleton-block" />
          <div className="h-4 w-4/5 editorial-skeleton-block" />
          <div className="h-14 w-full editorial-skeleton-block" />
        </div>
        <div className="h-40 border border-[#1C1917]/15 bg-[#F4EFE6] p-4 space-y-3">
          <div className="h-5 w-40 editorial-skeleton-block" />
          <div className="h-4 w-3/4 editorial-skeleton-block" />
          <div className="h-14 w-full editorial-skeleton-block" />
        </div>
      </div>
    </div>
  );
};

export const EditorialCardGridSkeleton: React.FC<{ count?: number; columnsClass?: string }> = ({
  count = 6,
  columnsClass = 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
}) => {
  return (
    <div aria-busy="true" className={`grid ${columnsClass} gap-4`}>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="h-44 border border-[#1C1917]/20 bg-[#F4EFE6] p-4 space-y-3 rounded-none"
        >
          <div className="flex items-center justify-between">
            <div className="h-4 w-20 editorial-skeleton-block" />
            <div className="h-4 w-14 editorial-skeleton-block" />
          </div>
          <div className="h-6 w-4/5 editorial-skeleton-block" />
          <div className="h-4 w-full editorial-skeleton-block" />
          <div className="h-4 w-2/3 editorial-skeleton-block" />
        </div>
      ))}
    </div>
  );
};
