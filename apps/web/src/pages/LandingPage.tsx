import { Link } from 'react-router-dom';
import { APP_NAME } from '@ai-review/shared';
import { SeverityBadge } from '../components/SeverityBadge';

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#16213A]">
      <header className="border-b border-[#D9DEE8] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link to="/" className="text-base font-semibold tracking-tight text-[#16213A]">
            {APP_NAME}
          </Link>
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="inline-flex min-h-[44px] items-center rounded-[6px] px-3 text-sm font-medium text-[#16213A] hover:bg-[#F7F9FC]"
            >
              Log in
            </Link>
            <Link
              to="/signup"
              className="inline-flex min-h-[44px] items-center rounded-[6px] bg-[#3446C8] px-4 text-sm font-medium text-white hover:opacity-90"
            >
              Sign up
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
        <section className="max-w-3xl">
          <h1 className="text-3xl font-bold tracking-tight text-[#16213A] sm:text-4xl">
            Get your code reviewed before anyone else sees it
          </h1>
          <p className="mt-4 text-base text-[#5A6478]">
            Paste a snippet or upload source files in JavaScript, TypeScript, or Python to get
            static analysis, complexity metrics, and a structured AI review in one place.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              to="/signup"
              className="inline-flex min-h-[44px] items-center rounded-[6px] bg-[#3446C8] px-5 text-sm font-medium text-white hover:opacity-90"
            >
              Create free account
            </Link>
            <Link
              to="/login"
              className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[#D9DEE8] bg-white px-5 text-sm font-medium text-[#16213A] hover:bg-[#F7F9FC]"
            >
              Log in
            </Link>
          </div>
        </section>

        {/* Static HTML annotated margin example */}
        <section className="mt-10 rounded-[4px] border border-[#D9DEE8] bg-white">
          <div className="border-b border-[#D9DEE8] bg-[#F7F9FC] px-4 py-2 text-xs font-medium text-[#5A6478]">
            Example annotated review — auth.js
          </div>
          <div className="grid divide-y divide-[#D9DEE8] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            <div className="overflow-x-auto p-4 font-mono text-xs leading-6 lg:col-span-7">
              <div className="flex gap-4">
                <span className="w-6 select-none text-right text-[#5A6478]">1</span>
                <code>export function runUserFilter(expr, items) {'{'}</code>
              </div>
              <div className="flex gap-4 bg-[#FDECEC]/60">
                <span className="w-6 select-none text-right text-[#B3261E]">2</span>
                <code>  const fn = eval(&apos;(&apos; + expr + &apos;)&apos;);</code>
              </div>
              <div className="flex gap-4">
                <span className="w-6 select-none text-right text-[#5A6478]">3</span>
                <code>  const unusedFlag = true;</code>
              </div>
              <div className="flex gap-4 bg-[#FEF7E0]/60">
                <span className="w-6 select-none text-right text-[#7A5C00]">4</span>
                <code>  return items.filter(fn);</code>
              </div>
              <div className="flex gap-4">
                <span className="w-6 select-none text-right text-[#5A6478]">5</span>
                <code>{'}'}</code>
              </div>
            </div>
            <div className="space-y-3 p-4 lg:col-span-5">
              <div className="rounded-[4px] border border-[#D9DEE8] p-3">
                <div className="flex items-center gap-2">
                  <SeverityBadge severity="critical" />
                  <span className="text-xs text-[#5A6478]">Line 2 · Static (Security)</span>
                </div>
                <p className="mt-1.5 text-sm font-medium text-[#16213A]">
                  Avoid eval() on dynamic input
                </p>
                <p className="mt-1 text-xs text-[#5A6478]">
                  Executing strings with eval() exposes your app to arbitrary code execution.
                </p>
              </div>
              <div className="rounded-[4px] border border-[#D9DEE8] p-3">
                <div className="flex items-center gap-2">
                  <SeverityBadge severity="medium" />
                  <span className="text-xs text-[#5A6478]">Line 3 · Static (Unused)</span>
                </div>
                <p className="mt-1.5 text-sm font-medium text-[#16213A]">
                  &apos;unusedFlag&apos; is assigned a value but never used
                </p>
                <p className="mt-1 text-xs text-[#5A6478]">
                  Remove dead variables to keep functions clear and maintainable.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-12 grid gap-6 md:grid-cols-3">
          <div className="rounded-[4px] border border-[#D9DEE8] bg-white p-5">
            <h2 className="text-base font-semibold text-[#16213A]">1. Submit</h2>
            <p className="mt-2 text-sm text-[#5A6478]">
              Paste up to 50,000 characters or upload up to 5 UTF-8 source files (.js, .jsx, .ts,
              .tsx, .py).
            </p>
          </div>
          <div className="rounded-[4px] border border-[#D9DEE8] bg-white p-5">
            <h2 className="text-base font-semibold text-[#16213A]">2. Analyse</h2>
            <p className="mt-2 text-sm text-[#5A6478]">
              Stage 1 runs ESLint, Prettier, Pylint/Bandit, duplication checks, and AST cyclomatic
              complexity. Stage 2 adds AI review, docs, and refactoring notes.
            </p>
          </div>
          <div className="rounded-[4px] border border-[#D9DEE8] bg-white p-5">
            <h2 className="text-base font-semibold text-[#16213A]">3. Fix</h2>
            <p className="mt-2 text-sm text-[#5A6478]">
              Click any finding to jump to the exact line in your code, read the explanation, and
              copy the suggested fix.
            </p>
          </div>
        </section>

        <section className="mt-10 rounded-[4px] border border-[#D9DEE8] bg-white p-5">
          <h2 className="text-base font-semibold text-[#16213A]">What it checks</h2>
          <ul className="mt-3 grid gap-2 text-sm text-[#5A6478] sm:grid-cols-2 lg:grid-cols-3">
            <li>Syntax errors and undefined names</li>
            <li>Unused variables and imports</li>
            <li>Runtime risks and security warnings</li>
            <li>Formatting and style consistency</li>
            <li>Duplicate code blocks</li>
            <li>Cyclomatic complexity per function</li>
          </ul>
        </section>

        <section className="mt-6 rounded-[4px] border border-[#D9DEE8] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#16213A]">Privacy notice</h2>
          <p className="mt-1 text-sm text-[#5A6478]">
            Submitted code is stored in your account history and sent to Google&apos;s AI service
            for review. Do not submit secrets, API keys, passwords, or confidential code.
          </p>
        </section>
      </main>

      <footer className="border-t border-[#D9DEE8] bg-white py-6">
        <div className="mx-auto max-w-6xl px-4 text-xs text-[#5A6478] sm:px-6">
          {APP_NAME} — Automated static analysis and AI code review for JavaScript, TypeScript, and
          Python.
        </div>
      </footer>
    </div>
  );
}
