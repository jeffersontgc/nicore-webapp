interface Props {
  label?: string;
  className?: string;
}

const Loader = ({ label = "Cargando…", className = "" }: Props) => {
  return (
    <div
      role="status"
      className={`flex items-center justify-center gap-2.5 py-8 text-sm text-tenue ${className}`}
    >
      <span
        aria-hidden="true"
        className="size-4 animate-spin rounded-full border-2 border-borde border-t-violeta motion-reduce:animate-none"
      />
      {label}
    </div>
  );
};

export default Loader;
