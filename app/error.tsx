"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
      <p className="eyebrow">Code blue</p>
      <h1 className="display mt-4 text-5xl sm:text-6xl">The examiner fainted.</h1>
      <p className="mt-5 max-w-xl text-lg text-ink-2">
        Something broke while preparing this report. It&apos;s been logged — trying again usually brings it round.
      </p>
      <button onClick={reset} className="btn btn-primary mt-8">Resuscitate</button>
    </div>
  );
}
