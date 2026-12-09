import { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui';
import { prepareImage } from '../../lib/imageResize';
import { IMAGE_TYPES, MAX_SOURCE_BYTES, validateImageFile } from '../../lib/imageUpload';
import { mapServerError } from '../formErrors';
import { uploadImage } from '../../services/adminApi';

/**
 * Image picker with preview. Uploads the chosen file straight away and reports the
 * returned URL through `onChange`; the Remove button reports ''. The form decides
 * when the URL is saved. `previewWidth` and `previewHeight` set the preview's
 * intrinsic size, which also reserves its space in the layout.
 */
const ImageField = ({ id, value, onChange, error, describedBy, previewWidth = 320, previewHeight = 180, className }) => {
    const inputRef = useRef(null);
    const [uploading, setUploading] = useState(false);
    const [uploadError, setUploadError] = useState('');

    const onFile = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = ''; // picking the same file again should still fire
        if (!file) return;
        // Check the type first; the 3 MB limit applies after downscaling, so a large photo is fine.
        const problem = file.size > MAX_SOURCE_BYTES ? 'Use an image under 25 MB.' : validateImageFile({ type: file.type, size: 0 });
        if (problem) {
            setUploadError(problem);
            return;
        }
        setUploadError('');
        setUploading(true);
        try {
            // Large images are scaled down and re-encoded as WebP first (lib/imageResize.js).
            const prepared = await prepareImage(file);
            const tooBig = validateImageFile(prepared);
            if (tooBig) {
                setUploadError(tooBig);
                setUploading(false);
                return;
            }
            onChange(await uploadImage(prepared));
        } catch (err) {
            setUploadError(mapServerError(err).message);
        }
        setUploading(false);
    };

    const message = uploadError || error;

    return (
        <div className={className}>
            {value && (
                <img
                    src={value}
                    alt="Preview"
                    width={previewWidth}
                    height={previewHeight}
                    className="mb-3 h-auto max-w-full rounded-md border border-line object-cover"
                    style={{ aspectRatio: `${previewWidth} / ${previewHeight}`, width: previewWidth }}
                />
            )}
            <div className="flex flex-wrap items-center gap-3">
                <input
                    ref={inputRef}
                    id={id}
                    type="file"
                    accept={IMAGE_TYPES.join(',')}
                    onChange={onFile}
                    disabled={uploading}
                    aria-describedby={describedBy}
                    aria-invalid={message ? true : undefined}
                    className="peer sr-only"
                />
                <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => inputRef.current?.click()}
                    disabled={uploading}
                    className="peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"
                >
                    <ImagePlus size={16} aria-hidden="true" />
                    {uploading ? 'Uploading…' : value ? 'Replace image' : 'Choose image'}
                </Button>
                {value && !uploading && (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                            setUploadError('');
                            onChange('');
                        }}
                    >
                        <Trash2 size={16} aria-hidden="true" />
                        Remove
                    </Button>
                )}
            </div>
            {uploadError && (
                <p role="alert" className="mt-1.5 text-sm text-danger">
                    {uploadError}
                </p>
            )}
        </div>
    );
};

export default ImageField;
