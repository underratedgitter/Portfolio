/** Printer's crop marks: a section's rule carried 1px-thin into the page margin on both sides. The parent must be `relative` and as wide as the frame. */
export function CropMarks({ side = "bottom" }: { side?: "top" | "bottom" }) {
  const edge = side === "top" ? "top-0" : "bottom-0";
  return (
    <>
      <span aria-hidden className={`pointer-events-none absolute -left-[9px] h-px w-2 bg-white ${edge}`} />
      <span aria-hidden className={`pointer-events-none absolute -right-[9px] h-px w-2 bg-white ${edge}`} />
    </>
  );
}
