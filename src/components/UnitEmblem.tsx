export function UnitEmblem({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M20 3L34 8.5V19.5C34 27.6 28 33.9 20 37C12 33.9 6 27.6 6 19.5V8.5L20 3Z"
        fill="#153322"
        stroke="#C89216"
        strokeWidth="1.75"
      />
      <path
        d="M20 6.5L30.5 10.8V19.3C30.5 25.7 25.8 30.7 20 33.3C14.2 30.7 9.5 25.7 9.5 19.3V10.8L20 6.5Z"
        stroke="#C89216"
        strokeOpacity="0.55"
        strokeWidth="1"
      />
      <path
        d="M20 11.5L22.3 16.4L27.7 17.1L23.7 20.8L24.8 26.2L20 23.5L15.2 26.2L16.3 20.8L12.3 17.1L17.7 16.4L20 11.5Z"
        fill="#F2C94C"
      />
    </svg>
  );
}
