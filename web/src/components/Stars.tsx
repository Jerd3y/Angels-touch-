import { Star, StarHalf } from 'lucide-react';

export function Stars({
  rating,
  size = 'w-4 h-4',
  colour = 'text-star',
  emptyColour = 'opacity-25',
}: {
  rating: number;
  size?: string;
  colour?: string;
  emptyColour?: string;
}) {
  const full = Math.floor(rating);
  const half = rating - full >= 0.5;

  return (
    <span className={`inline-flex items-center gap-0.5 ${colour}`} aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((index) => {
        if (index <= full) return <Star key={index} className={`${size} fill-current`} />;
        if (index === full + 1 && half) return <StarHalf key={index} className={size} />;
        return <Star key={index} className={`${size} ${emptyColour}`} />;
      })}
    </span>
  );
}
