// Progress bar whose fill is clamped to 0-100 even if the backend rounds outside.
export default function Bar({
  percent,
  track,
  fill,
}: {
  percent: number;
  track: string;
  fill: string;
}) {
  return (
    <span className={`block overflow-hidden rounded-full ${track}`}>
      <span
        className={`block h-full rounded-full ${fill}`}
        style={{ width: `${Math.min(Math.max(percent, 0), 100)}%` }}
      />
    </span>
  );
}
