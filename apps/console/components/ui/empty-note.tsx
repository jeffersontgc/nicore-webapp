interface Props {
  children: React.ReactNode;
}

/** Vacío tranquilo: no hay nada que hacer, y está bien. */
const EmptyNote = ({ children }: Props) => {
  return <p className="py-6 text-center text-sm text-tenue">{children}</p>;
};

export default EmptyNote;
