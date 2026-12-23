"use client";

export function SignOutConfirm({
  open,
  onYes,
  onNo,
}: {
  open: boolean;
  onYes: () => void;
  onNo: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
      role="presentation"
      onClick={onNo}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="sign-out-confirm-title"
        className="w-full max-w-sm rounded-bobal-card border border-[#dde3e4] bg-white p-6 text-bobal-ink shadow-lg"
        onClick={(event) => event.stopPropagation()}
      >
        <p id="sign-out-confirm-title" className="m-0 font-poppins text-base font-semibold text-bobal-ink">
          are you want to signout
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            className="rounded-bobal border border-[#dde3e4] bg-white px-4 py-2 font-poppins text-sm font-medium text-bobal-ink hover:bg-bobal-cream"
            onClick={onNo}
          >
            No
          </button>
          <button
            type="button"
            className="rounded-bobal bg-bobal-orange px-4 py-2 font-poppins text-sm font-medium text-white hover:bg-[#e4570c]"
            onClick={onYes}
          >
            Yes
          </button>
        </div>
      </div>
    </div>
  );
}
