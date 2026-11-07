import Link from "next/link";
import Stamp from "@/components/ui/Stamp";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
      <Stamp rotate={-7} delay={150} className="text-4xl">
        404
        <span className="mt-1 font-mono text-[10px] tracking-widest">no body found</span>
      </Stamp>
      <h1 className="display mt-10 text-5xl sm:text-6xl">This drawer is empty.</h1>
      <p className="mt-5 max-w-xl text-lg text-ink-2">
        Either the page doesn&apos;t exist, or that contest hasn&apos;t been brought into the morgue yet.
      </p>
      <p className="hand mt-2 text-2xl">try one of the contests on file →</p>
      <Link href="/#contests" className="btn btn-primary mt-8">Open the filing cabinet</Link>
    </div>
  );
}
