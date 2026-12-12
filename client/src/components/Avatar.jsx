import './Avatar.css';

export default function Avatar({ name, size = 48 }) {
  const initial = name ? name.charAt(0).toUpperCase() : '?';
  return (
    <div className="avatar" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {initial}
    </div>
  );
}
