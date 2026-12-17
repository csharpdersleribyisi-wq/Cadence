import React from 'react';
import { CalendarClock, CheckSquare, GripVertical, ListTodo, AlertCircle } from 'lucide-react';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export const SignedOutLanding: React.FC<SignedOutLandingProps> = ({
  onSignIn,
  isSigningIn,
  notice,
}) => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Clean Top Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Cadence
          </span>
          <span className="text-sm text-slate-500 whitespace-nowrap shrink-0">
            Daily Time-Blocking for Google Tasks
          </span>
        </div>
      </header>

      {/* Main Connect Viewport */}
      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          {/* Left: Connect Copy & Official Sign-In Button */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-8 sm:p-10 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-blue-700 tracking-wide mb-3">
                Google Tasks Sync
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
                Turn your Google Tasks into a focused hourly plan.
              </h1>
              <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
                Connect your Google account to load your real Google Tasks lists, drag items directly onto today&apos;s hourly schedule, and check them off as you move through your day.
              </p>

              <div className="mt-8 space-y-4 border-t border-slate-100 pt-6">
                <div className="flex items-start gap-3">
                  <ListTodo className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Live Google Tasks lists
                    </p>
                    <p className="text-sm text-slate-600">
                      Browse, search, and add tasks across every list in your Google Tasks workspace.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <GripVertical className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Drag-and-drop time blocking
                    </p>
                    <p className="text-sm text-slate-600">
                      Place tasks into 30-minute slots from 6:00 AM to 10:30 PM and resize durations on the fly.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <CheckSquare className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Check off with explicit confirmation
                    </p>
                    <p className="text-sm text-slate-600">
                      Mark scheduled blocks done as you go and sync completion status back to Google Tasks.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-100">
              {notice && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{notice}</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="gsi-material-button"
                  aria-label="Sign in with Google"
                >
                  <div className="gsi-material-button-state" />
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <svg
                        version="1.1"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 48 48"
                        style={{ display: 'block' }}
                      >
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                        <path fill="none" d="M0 0h48v48H0z" />
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents">
                      {isSigningIn ? 'Connecting Google Account…' : 'Sign in with Google'}
                    </span>
                  </div>
                </button>
                <p className="text-xs text-slate-500">
                  Accesses Google Tasks only with your permission.
                </p>
              </div>
            </div>
          </div>

          {/* Right: Clean Structural Time-Grid Architectural Schematic */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <span className="text-xs font-medium text-slate-500">
                  How daily time-blocking works
                </span>
                <CalendarClock className="w-4 h-4 text-slate-400" />
              </div>

              <div className="mt-6 space-y-5">
                <div className="flex items-baseline gap-4">
                  <span className="font-mono tabular-nums text-xs font-medium text-slate-400 w-10 shrink-0">
                    01
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Connect your task lists
                    </p>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      Sign in with Google to load your personal and work task lists in real time.
                    </p>
                  </div>
                </div>

                <div className="flex items-baseline gap-4">
                  <span className="font-mono tabular-nums text-xs font-medium text-slate-400 w-10 shrink-0">
                    02
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Assign hours to priorities
                    </p>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      Drag tasks onto today&apos;s hourly grid and adjust block lengths in 30-minute increments.
                    </p>
                  </div>
                </div>

                <div className="flex items-baseline gap-4">
                  <span className="font-mono tabular-nums text-xs font-medium text-slate-400 w-10 shrink-0">
                    03
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Execute and check off
                    </p>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      Follow the live time marker through your day and confirm completions back to Google Tasks.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Minimal geometric timeline schematic (not fake user data) */}
            <div className="mt-8 pt-6 border-t border-slate-100">
              <svg
                viewBox="0 0 320 110"
                className="w-full h-auto"
                aria-hidden="true"
              >
                <line x1="48" y1="16" x2="312" y2="16" stroke="#E2E8F0" strokeWidth="1" />
                <line x1="48" y1="52" x2="312" y2="52" stroke="#E2E8F0" strokeWidth="1" />
                <line x1="48" y1="88" x2="312" y2="88" stroke="#E2E8F0" strokeWidth="1" />
                <text x="6" y="20" fill="#94A3B8" fontSize="10" fontFamily="JetBrains Mono, monospace">09:00</text>
                <text x="6" y="56" fill="#94A3B8" fontSize="10" fontFamily="JetBrains Mono, monospace">10:00</text>
                <text x="6" y="92" fill="#94A3B8" fontSize="10" fontFamily="JetBrains Mono, monospace">11:00</text>
                <rect x="56" y="20" width="248" height="28" rx="6" fill="#EFF6FF" stroke="#BFDBFE" strokeWidth="1" />
                <rect x="56" y="56" width="248" height="44" rx="6" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
                <line x1="48" y1="44" x2="312" y2="44" stroke="#2563EB" strokeWidth="1.5" />
                <circle cx="48" cy="44" r="3" fill="#2563EB" />
              </svg>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
