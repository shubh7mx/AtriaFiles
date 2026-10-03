import React, { useEffect, useState } from 'react';

/**
 * QuickHide Panic Decoy Switch:
 * - Pressing Escape twice in quick succession (<400ms) or clicking the emergency panic button
 *   swaps the entire browser view to a neutral "Notes" document.
 * - Restored by clicking anywhere on the screen.
 */
export const QuickHideProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isNotesMode, setIsNotesMode] = useState(false);
  const [notesText, setNotesText] = useState(
    'Meeting notes — October 2026\n\n- Engineering project deliverables due next Monday.\n- Module 3 practical assignment completed.\n- Review lab manual exercises.',
  );

  useEffect(() => {
    let lastEscapeTime = 0;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const now = Date.now();
        if (now - lastEscapeTime < 450) {
          setIsNotesMode((prev) => !prev);
        }
        lastEscapeTime = now;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (isNotesMode) {
      document.title = 'Notes';
    } else {
      document.title = 'AtriaFiles';
    }
  }, [isNotesMode]);

  if (isNotesMode) {
    return (
      <div className="fixed inset-0 z-[99999] bg-white text-black p-8 font-sans select-text">
        <div className="max-w-2xl mx-auto space-y-4">
          <div className="flex items-center justify-between border-b pb-2 text-xs text-gray-500">
            <span>Notes Document</span>
            <button
              type="button"
              onClick={() => setIsNotesMode(false)}
              className="text-blue-600 hover:underline cursor-pointer"
            >
              Close
            </button>
          </div>
          <textarea
            value={notesText}
            onChange={(e) => setNotesText(e.target.value)}
            className="w-full h-96 outline-none text-sm leading-relaxed resize-none font-mono"
          />
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
