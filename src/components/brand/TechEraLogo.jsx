import logoUrl from '../../assets/tech-era-logo.png';

/**
 * Displays the official Tech Era Team circular emblem using the original asset
 * without redrawing, recoloring, or distorting its proportions.
 */
export function TechEraLogo({ size = 40, className = '' }) {
  return (
    <span
      style={{ width: size, height: size }}
      className={`relative inline-block shrink-0 overflow-hidden rounded-full bg-brand-purple-600 select-none ${className}`}
    >
      <img
        src={logoUrl}
        alt="Logotipo oficial da Equipe Tech Era"
        draggable={false}
        style={{
          width: '117.8%',
          maxWidth: 'none',
          height: 'auto',
          transform: 'translate(-7.19%, -18.59%)',
        }}
        className="block"
      />
    </span>
  );
}
