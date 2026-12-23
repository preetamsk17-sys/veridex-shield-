import React, { useEffect, useState } from 'react';
import { CheckCircle2, Cloud, Code2, Copy, Smartphone } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface AndroidFile {
  path: string;
  content: string;
}

interface AndroidCompanionViewProps {
  isFirebaseSignedIn: boolean;
  userEmail?: string | null;
  syncedScansCount: number;
  pairedDevices: Array<{ id: string; platform: string; deviceName: string; appVersion: string }>;
}

export const AndroidCompanionView: React.FC<AndroidCompanionViewProps> = ({
  isFirebaseSignedIn,
  userEmail,
  syncedScansCount,
  pairedDevices,
}) => {
  const [files, setFiles] = useState<AndroidFile[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch('/api/android-source')
      .then((r) => (r.ok ? r.json() : { files: [] }))
      .then((data: { files: AndroidFile[] }) => {
        setFiles(data.files || []);
        if (data.files?.length) {
          setSelectedPath(data.files[0].path);
        }
      })
      .catch(() => {});
  }, []);

  const activeFile = files.find((f) => f.path === selectedPath) || files[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#141413]">
            Android Companion &amp; Cloud Sync
          </h3>
          <Smartphone className="w-4 h-4 text-[#1D5FBF]" aria-hidden="true" />
        </div>

        <p className="text-xs text-[#141413]/75 leading-relaxed">
          Install Veridex as a standalone Android PWA or inspect the native Kotlin Jetpack Compose companion in{' '}
          <code className="font-mono text-[#1D5FBF] bg-[#f2f0ea] px-1.5 py-0.5 rounded">/android</code> synced with Firestore.
        </p>

        <div className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-3.5 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#141413]/65">Cloud Sync Status</span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#141413] truncate">
              <Cloud className="w-3.5 h-3.5 text-[#1D5FBF] shrink-0" aria-hidden="true" />
              {isFirebaseSignedIn ? `Synced (${userEmail})` : 'Sign in via History → Sync'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#141413]/65">Synced Scan Records</span>
            <span className="font-mono font-bold text-[#1D5FBF] tabular-nums">{syncedScansCount}</span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-[#141413]">Install Standalone App</div>
          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton />
            <span className="text-xs text-[#141413]/65">
              Or use Chrome Menu → &ldquo;Add to Home Screen&rdquo;.
            </span>
          </div>
        </div>

        <div className="pt-3 border-t border-[#141413]/12 space-y-2">
          <div className="text-xs font-semibold text-[#141413]">Registered Devices</div>
          {pairedDevices.length === 0 ? (
            <p className="text-xs text-[#141413]/65">
              Sign in with Google OAuth to view paired Web &amp; Android devices.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {pairedDevices.map((d) => (
                <li
                  key={d.id}
                  className="flex items-center justify-between rounded-xl border border-[#141413]/12 bg-[#faf9f6] px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0F6B45]" aria-hidden="true" />
                    <span className="font-medium text-[#141413] capitalize">{d.platform}</span>
                    <span className="text-[#141413]/65 truncate max-w-[140px]">{d.deviceName}</span>
                  </div>
                  <span className="font-mono text-[#141413]/65">{d.appVersion}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Native Kotlin Source Browser */}
      <div className="lg:col-span-7 rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#141413]/12 pb-3">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-[#1D5FBF]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[#141413]">
              Native Android Companion Source (/android)
            </h3>
          </div>
          {activeFile && (
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(activeFile.content);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] rounded-lg border border-[#141413]/15 bg-[#faf9f6] px-3 py-1.5 text-xs font-medium text-[#141413] hover:border-[#1D5FBF]/50 hover:text-[#1D5FBF] transition-colors"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              {copied ? 'Copied' : 'Copy File'}
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {files.map((f) => (
            <button
              key={f.path}
              type="button"
              onClick={() => setSelectedPath(f.path)}
              className={`rounded-lg min-h-[44px] sm:min-h-[36px] px-3 py-1.5 font-mono text-xs transition-colors ${
                activeFile?.path === f.path
                  ? 'bg-[#1D5FBF] text-white font-bold shadow-sm'
                  : 'border border-[#141413]/12 bg-[#faf9f6] text-[#141413]/75 hover:bg-[#f2f0ea] hover:text-[#141413]'
              }`}
            >
              {f.path.split('/').pop()}
            </button>
          ))}
        </div>

        {activeFile && (
          <pre className="max-h-[420px] overflow-auto rounded-xl border border-[#141413]/12 bg-[#f2f0ea] p-4 font-mono text-xs text-[#141413] leading-relaxed">
            {activeFile.content}
          </pre>
        )}
      </div>
    </div>
  );
};
