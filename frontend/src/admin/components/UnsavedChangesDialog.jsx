import ConfirmDialog from './ConfirmDialog';

/** Shown when useUnsavedChanges blocks an in-app navigation. */
const UnsavedChangesDialog = ({ guard }) => (
    <ConfirmDialog
        open={guard.blocked}
        title="Leave without saving?"
        message="You have unsaved changes. If you leave this page, they will be lost."
        confirmLabel="Leave page"
        cancelLabel="Stay"
        onConfirm={guard.leave}
        onCancel={guard.stay}
    />
);

export default UnsavedChangesDialog;
