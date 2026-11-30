import { useState, useCallback, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Upload, File as FileIcon, Download, Trash2, Paperclip, Printer, Eye, X, FileText, Image as ImageIcon } from 'lucide-react';
import type { FileAttachment } from '../types';
import { Modal } from './Modal';

function isImage(fileType: string | null, fileName: string): boolean {
  if (fileType) return fileType.startsWith('image/');
  return /\.(jpg|jpeg|png|gif|webp|svg|bmp)$/i.test(fileName);
}

function isPdf(fileType: string | null, fileName: string): boolean {
  if (fileType) return fileType === 'application/pdf';
  return /\.pdf$/i.test(fileName);
}

function formatSize(bytes: number | null): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

function formatDate(iso: string): string {
  try { return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); }
  catch { return ''; }
}

export function FileAttachments({ entityType, entityId }: { entityType: string; entityId: string }) {
  const [attachments, setAttachments] = useState<FileAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewAtt, setPreviewAtt] = useState<FileAttachment | null>(null);

  const loadAttachments = useCallback(async () => {
    const { data, error: qError } = await supabase
      .from('file_attachments')
      .select('*, uploader:profiles!uploaded_by(full_name)')
      .eq('entity_type', entityType)
      .eq('entity_id', entityId)
      .order('created_at', { ascending: false });
    if (qError) setError(qError.message);
    else setAttachments((data || []) as FileAttachment[]);
    setLoading(false);
  }, [entityType, entityId]);

  useEffect(() => { loadAttachments(); }, [loadAttachments]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);
    const { data: userData } = await supabase.auth.getUser();
    const uploaderId = userData.user?.id;

    for (const file of Array.from(files)) {
      const filePath = `${entityType}/${entityId}/${Date.now()}-${file.name.replace(/\s/g, '_')}`;
      const { error: uploadError } = await supabase.storage.from('attachments').upload(filePath, file);
      if (uploadError) { setError(uploadError.message); continue; }
      const { data: { publicUrl } } = supabase.storage.from('attachments').getPublicUrl(filePath);
      const { error: insertError } = await supabase.from('file_attachments').insert({
        entity_type: entityType, entity_id: entityId, file_name: file.name,
        file_path: filePath, file_url: publicUrl, file_type: file.type, file_size: file.size,
        uploaded_by: uploaderId,
      });
      if (insertError) setError(insertError.message);
    }
    setUploading(false);
    loadAttachments();
    e.target.value = '';
  };

  const handleDelete = async (att: FileAttachment) => {
    if (att.file_path) await supabase.storage.from('attachments').remove([att.file_path]);
    await supabase.from('file_attachments').delete().eq('id', att.id);
    loadAttachments();
  };

  const handleDownload = (att: FileAttachment) => {
    if (!att.file_url) return;
    const a = document.createElement('a');
    a.href = att.file_url;
    a.download = att.file_name;
    a.target = '_blank';
    a.click();
  };

  const handlePrintFile = (att: FileAttachment) => {
    const url = att.file_url;
    if (!url) return;
    if (isPdf(att.file_type, att.file_name)) {
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.src = url;
      document.body.appendChild(iframe);
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          window.open(url, '_blank');
        }
        setTimeout(() => document.body.removeChild(iframe), 1000);
      };
    } else if (isImage(att.file_type, att.file_name)) {
      const win = window.open('', '_blank');
      if (!win) return;
        win.document.write(`
        <html><head><title>Print ${att.file_name}</title>
        <style>body{margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;} img{max-width:100%;height:auto;}</style>
        </head><body><img src="${url}" onload="window.print()" /></body></html>
      `);
      win.document.close();
    } else {
      window.open(url, '_blank');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-earth-700 flex items-center gap-1.5">
          <Paperclip className="w-4 h-4" /> Attachments {attachments.length > 0 && `(${attachments.length})`}
        </h4>
        <label className="btn-secondary cursor-pointer text-xs px-3 py-1.5">
          <Upload className="w-3.5 h-3.5" /> {uploading ? 'Uploading...' : 'Upload Files'}
          <input type="file" className="hidden" onChange={handleUpload} disabled={uploading} multiple />
        </label>
      </div>

      {error && <div className="p-2.5 bg-error-50 border border-error-200 rounded-lg text-xs text-error-700">{error}</div>}

      {loading ? (
        <p className="text-xs text-earth-400">Loading...</p>
      ) : attachments.length === 0 ? (
        <p className="text-xs text-earth-400">No files attached yet. Upload documents, images, or reports.</p>
      ) : (
        <div className="space-y-2">
          {attachments.map(att => {
            const image = isImage(att.file_type, att.file_name);
            const pdf = isPdf(att.file_type, att.file_name);
            return (
              <div key={att.id} className="flex items-center gap-3 p-2.5 bg-earth-50 rounded-lg border border-earth-100 hover:border-earth-200 transition-colors">
                <div className="flex-shrink-0 p-2 bg-white rounded-lg border border-earth-100">
                  {image ? <ImageIcon className="w-4 h-4 text-accent-600" /> : pdf ? <FileText className="w-4 h-4 text-error-500" /> : <FileIcon className="w-4 h-4 text-earth-400" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-earth-700 truncate">{att.file_name}</p>
                  <p className="text-xs text-earth-400">{formatSize(att.file_size)}{att.created_at && ` · ${formatDate(att.created_at)}`}</p>
                </div>
                <div className="flex items-center gap-0.5">
                  {(image || pdf) && att.file_url && (
                    <button onClick={() => setPreviewAtt(att)} className="p-1.5 hover:bg-earth-100 rounded text-earth-500 transition-colors" title="Preview">
                      <Eye className="w-4 h-4" />
                    </button>
                  )}
                  {att.file_url && (
                    <button onClick={() => handleDownload(att)} className="p-1.5 hover:bg-earth-100 rounded text-earth-500 transition-colors" title="Download">
                      <Download className="w-4 h-4" />
                    </button>
                  )}
                  {att.file_url && (image || pdf) && (
                    <button onClick={() => handlePrintFile(att)} className="p-1.5 hover:bg-earth-100 rounded text-earth-500 transition-colors" title="Print">
                      <Printer className="w-4 h-4" />
                    </button>
                  )}
                  <button onClick={() => handleDelete(att)} className="p-1.5 hover:bg-error-50 rounded text-error-500 transition-colors" title="Delete">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {previewAtt && (
        <Modal open onClose={() => setPreviewAtt(null)} title={previewAtt.file_name} size="xl">
          <FilePreview attachment={previewAtt} onPrint={() => handlePrintFile(previewAtt)} onDownload={() => handleDownload(previewAtt)} />
        </Modal>
      )}
    </div>
  );
}

function FilePreview({ attachment, onPrint, onDownload }: { attachment: FileAttachment; onPrint: () => void; onDownload: () => void }) {
  const image = isImage(attachment.file_type, attachment.file_name);
  const pdf = isPdf(attachment.file_type, attachment.file_name);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end gap-2">
        <button onClick={onDownload} className="btn-secondary text-sm">
          <Download className="w-4 h-4" /> Download
        </button>
        <button onClick={onPrint} className="btn-secondary text-sm">
          <Printer className="w-4 h-4" /> Print
        </button>
      </div>
      <div className="border border-earth-200 rounded-lg overflow-hidden bg-earth-50 flex items-center justify-center min-h-[300px] max-h-[60vh]">
        {image ? (
          <img src={attachment.file_url || ''} alt={attachment.file_name} className="max-w-full max-h-[60vh] object-contain" />
        ) : pdf ? (
          <iframe src={attachment.file_url + '#toolbar=0'} title={attachment.file_name} className="w-full h-[60vh] border-0" />
        ) : (
          <div className="text-center p-8">
            <FileIcon className="w-12 h-12 text-earth-300 mx-auto mb-3" />
            <p className="text-sm text-earth-500 mb-1">Preview not available for this file type.</p>
            <p className="text-xs text-earth-400">{attachment.file_name}</p>
          </div>
        )}
      </div>
    </div>
  );
}
