/* Ramita de olivo (decorativa) para el encabezado del Inicio: trazo fino y hojas en los verdes de Weda. */
export function OliveBranch({ className }: { className?: string }) {
  const leaves = [
    [62, 30, -38], [74, 44, 28], [50, 48, -52], [64, 62, 22], [40, 66, -60], [52, 80, 14], [30, 86, -70], [42, 98, 8],
  ];
  return (
    <svg className={className} viewBox="0 0 120 130" fill="none" aria-hidden="true" focusable="false">
      <path d="M96 8C80 34 62 62 22 118" stroke="#6f7a4c" strokeWidth="1.6" strokeLinecap="round" />
      {leaves.map(([x, y, r], i) => (
        <ellipse key={i} cx={x} cy={y} rx="13" ry="5.2" transform={`rotate(${r} ${x} ${y})`} fill={i % 3 === 0 ? '#8b9663' : i % 3 === 1 ? '#a7b07f' : '#77834f'} opacity=".9" />
      ))}
      <circle cx="84" cy="22" r="3.2" fill="#5d6740" />
      <circle cx="36" cy="104" r="2.8" fill="#5d6740" />
    </svg>
  );
}
