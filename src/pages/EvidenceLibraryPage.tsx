import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { PageLoader, ErrorState, EmptyState } from '../components/Loading';
import { Modal } from '../components/Modal';
import { logAction } from '../lib/audit';
import { canCreate, canDelete } from '../lib/permissions';
import { downloadCSV } from '../lib/export';
import { useTracking } from '../lib/tracking';
import {
  Paperclip, Search, Image, Video, FileText, Music, Archive,
  File, Trash2, Upload, Download, Tag, Printer, Eye, Link2, RefreshCw,
} from 'lucide-react';
import { EVIDENCE_TYPE_LABELS, type EvidenceItem, type EvidenceFileType, type Beneficiary } from '../types';

const FILE_ICONS: Record<EvidenceFileType, typeof File> = {
  photo: Image,
  video: Video,
  pdf: FileText,
  document: File,
  audio: Music,
  archive: Archive,
  other: File,
};

function inferFileType(file: File): EvidenceFileType {
  const t = file.type.toLowerCase();
  if (t.startsWith('image/')) return 'photo';
  if (t.startsWith('video/')) return 'video';
  if (t.startsWith('audio/')) return 'audio';
  if (t === 'application/pdf') return 'pdf';
  if (t.includes('zip') || t.includes('rar') || t.includes('7z') || t.includes('tar')) return 'archive';
  return 'document';
}

function isImage(fileType: string | null, fileName: string): boolean {
  if (fileType) return fileType.startsWith('image/');
  return /\.(jpg|jpeg|png|gif|webp|svg|bmp)$/i.test(fileName);
}

function isPdf(fileType: string | null, fileName: string): boolean {
  if (fileType) return fileType === 'application/pdf';
  return /\.pdf$/i.test(fileName);
}

export function EvidenceLibraryPage() {
  const { profile } = useAuth();
  const { trackClick } = useTracking();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<(EvidenceItem & { beneficiary?: Beneficiary })[]>([]);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<EvidenceFileType | 'all'>('all');
  const [deleteTarget, setDeleteTarget] = useState<EvidenceItem | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [previewItem, setPreviewItem] = useState<EvidenceItem | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const isStudent = profile?.role === 'beneficiary';
  const canAdd = canCreate(profile, 'evidence_library');
  const canDel = canDelete(profile, 'evidence_library');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let query = supabase.from('evidence_library').select('*, beneficiary:beneficiaries(*)').order('created_at', { ascending: false });
      if (isStudent) query = query.eq('beneficiary_id', profile?.id || '');
      const { data, error: err } = await query;
      if (err) throw err;
      setEvidence((data || []) as (EvidenceItem & { beneficiary?: Beneficiary })[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load evidence');
    } finally {
      setLoading(false);
    }
  }, [isStudent, profile?.id]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const channel = supabase
      .channel('evidence-library-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'evidence_library' }, () => load())
      .subscribe((status) => setRealtimeConnected(status === 'SUBSCRIBED'));
    return () => { supabase.removeChannel(channel); };
  }, [load]);

  const handleDelete = async () => {
    if (!deleteTarget || !profile) return;
    if (deleteTarget.file_url) {
      const path = deleteTarget.file_url.split('/attachments/')[1];
      if (path) await supabase.storage.from('attachments').remove([path]);
    }
    await supabase.from('evidence_library').delete().eq('id', deleteTarget.id);
    await logAction({ userId: profile.id, action: 'delete', entityType: 'evidence_library', entityId: deleteTarget.id, details: { file_name: deleteTarget.file_name } });
    setDeleteTarget(null);
    load();
  };

  const handleExport = () => {
    trackClick('Export Evidence CSV');
    downloadCSV(
      evidence.map((e) => ({
        file_name: e.file_name,
        type: EVIDENCE_TYPE_LABELS[e.file_type],
        student: e.beneficiary ? `${e.beneficiary.first_name} ${e.beneficiary.last_name}` : '',
        description: e.description || '',
        tags: e.tags.join(', '),
        uploaded: new Date(e.created_at).toLocaleDateString(),
      })),
      `evidence-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { key: 'file_name', label: 'File Name' },
        { key: 'type', label: 'Type' },
        { key: 'student', label: 'Student' },
        { key: 'description', label: 'Description' },
        { key: 'tags', label: 'Tags' },
        { key: 'uploaded', label: 'Uploaded' },
      ]
    );
  };

  const handlePrint = (item: EvidenceItem) => {
    if (!item.file_url) return;
    if (isPdf(item.mime_type, item.file_name)) {
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.src = item.file_url;
      document.body.appendChild(iframe);
      iframe.onload = () => {
        try { iframe.contentWindow?.focus(); iframe.contentWindow?.print(); }
        catch { window.open(item.file_url!, '_blank'); }
        setTimeout(() => document.body.removeChild(iframe), 1000);
      };
    } else if (isImage(item.mime_type, item.file_name)) {
      const win = window.open('', '_blank');
      if (!win) return;
      win.document.write(`<html><head><title>Print ${item.file_name}</title><style>body{margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;} img{max-width:100%;height:auto;}</style></head><body><img src="${item.file_url}" onload="window.print()" /></body></html>`);
      win.document.close();
    } else {
      window.open(item.file_url, '_blank');
    }
  };

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const filtered = evidence.filter((e) => {
    if (filterType !== 'all' && e.file_type !== filterType) return false;
    if (!search.trim()) return true;
    return e.file_name.toLowerCase().includes(search.toLowerCase()) || (e.description || '').toLowerCase().includes(search.toLowerCase()) || e.tags.some((t) => t.toLowerCase().includes(search.toLowerCase()));
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-earth-800">Evidence Library</h1>
          <p className="text-earth-500 text-sm mt-0.5 flex items-center gap-2">
            Central repository of all learning evidence
            {realtimeConnected && <span className="flex items-center gap-1 text-success-600"><span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success-400 opacity-75" /><span className="relative inline-flex rounded-full h-2 w-2 bg-success-500" /></span> Live</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => { trackClick('Refresh Evidence'); load(); }} className="btn-secondary"><RefreshCw className="w-4 h-4" /> Refresh</button>
          {evidence.length > 0 && <button onClick={handleExport} className="btn-secondary"><Download className="w-4 h-4" /> Export CSV</button>}
          {canAdd && <button onClick={() => setShowUpload(true)} className="btn-primary"><Upload className="w-4 h-4" /> Upload Evidence</button>}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-7 gap-3">
        {(['photo', 'video', 'pdf', 'document', 'audio', 'archive', 'other'] as EvidenceFileType[]).map((type) => {
          const Icon = FILE_ICONS[type];
          const count = evidence.filter((e) => e.file_type === type).length;
          return (
            <div key={type} className={`card p-3 cursor-pointer transition-all ${filterType === type ? 'ring-2 ring-brand-400' : ''}`} onClick={() => setFilterType(filterType === type ? 'all' : type)}>
              <div className="flex items-center gap-2"><Icon className="w-4 h-4 text-brand-500" /><span className="text-xs text-earth-500">{EVIDENCE_TYPE_LABELS[type]}</span></div>
              <p className="text-lg font-bold text-earth-800 mt-1">{count}</p>
            </div>
          );
        })}
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-earth-400" />
        <input type="text" placeholder="Search evidence..." value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-10" />
      </div>

      {filtered.length === 0 ? (
        <div className="card"><EmptyState icon={<Paperclip className="w-8 h-8" />} title="No evidence found" message={canAdd ? "Upload evidence files to build your portfolio." : "No evidence available."} /></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map((item) => {
            const Icon = FILE_ICONS[item.file_type];
            const image = isImage(item.mime_type, item.file_name);
            const pdf = isPdf(item.mime_type, item.file_name);
            return (
              <div key={item.id} className="card overflow-hidden group hover:shadow-md transition-all">
                <div className="aspect-video bg-earth-50 flex items-center justify-center relative">
                  {item.file_type === 'photo' && item.file_url ? (
                    <img src={item.file_url} alt={item.file_name} className="w-full h-full object-cover" />
                  ) : (
                    <Icon className="w-12 h-12 text-earth-300" />
                  )}
                  <div className="absolute top-2 right-2 flex gap-1">
                    {(image || pdf) && item.file_url && (
                      <button onClick={() => setPreviewItem(item)} className="p-1.5 rounded-lg bg-white/80 hover:bg-white transition-all" title="Preview"><Eye className="w-3.5 h-3.5 text-earth-600" /></button>
                    )}
                    {canDel && <button onClick={() => setDeleteTarget(item)} className="p-1.5 rounded-lg bg-white/80 hover:bg-error-50 opacity-0 group-hover:opacity-100 transition-all"><Trash2 className="w-3.5 h-3.5 text-error-500" /></button>}
                  </div>
                </div>
                <div className="p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="badge bg-earth-100 text-earth-600">{EVIDENCE_TYPE_LABELS[item.file_type]}</span>
                    {!isStudent && item.beneficiary && <span className="text-xs text-earth-400">{item.beneficiary.first_name} {item.beneficiary.last_name}</span>}
                  </div>
                  <p className="text-sm font-medium text-earth-700 truncate">{item.file_name}</p>
                  {item.description && <p className="text-xs text-earth-500 mt-1 line-clamp-2">{item.description}</p>}
                  {item.tags.length > 0 && <div className="flex flex-wrap gap-1 mt-2">{item.tags.slice(0, 3).map((tag) => <span key={tag} className="text-xs px-1.5 py-0.5 bg-brand-50 text-brand-600 rounded">{tag}</span>)}</div>}
                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-earth-100">
                    <span className="text-xs text-earth-400">{item.created_at.slice(0, 10)}</span>
                    <div className="flex items-center gap-1">
                      {item.file_url && <a href={item.file_url} target="_blank" rel="noopener noreferrer" className="p-1 text-earth-400 hover:text-brand-600" title="Download"><Download className="w-4 h-4" /></a>}
                      {item.file_url && (image || pdf) && <button onClick={() => handlePrint(item)} className="p-1 text-earth-400 hover:text-brand-600" title="Print"><Printer className="w-4 h-4" /></button>}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showUpload && <UploadModal onClose={() => setShowUpload(false)} onSaved={() => { setShowUpload(false); load(); }} userId={profile?.id} beneficiaryId={isStudent ? profile?.id || '' : undefined} />}
      {deleteTarget && (
        <Modal open onClose={() => setDeleteTarget(null)} title="Confirm Delete" size="sm">
          <p className="text-earth-600">Delete <span className="font-semibold text-earth-800">{deleteTarget.file_name}</span>?</p>
          <div className="flex justify-end gap-3 mt-6"><button onClick={() => setDeleteTarget(null)} className="btn-secondary">Cancel</button><button onClick={handleDelete} className="btn-danger">Delete</button></div>
        </Modal>
      )}
      {previewItem && (
        <Modal open onClose={() => setPreviewItem(null)} title={previewItem.file_name} size="xl">
          <div className="space-y-4">
            <div className="flex items-center justify-end gap-2">
              {previewItem.file_url && <a href={previewItem.file_url} target="_blank" rel="noopener noreferrer" className="btn-secondary text-sm"><Download className="w-4 h-4" /> Download</a>}
              {previewItem.file_url && (isImage(previewItem.mime_type, previewItem.file_name) || isPdf(previewItem.mime_type, previewItem.file_name)) && <button onClick={() => handlePrint(previewItem)} className="btn-secondary text-sm"><Printer className="w-4 h-4" /> Print</button>}
            </div>
            <div className="border border-earth-200 rounded-lg overflow-hidden bg-earth-50 flex items-center justify-center min-h-[300px] max-h-[60vh]">
              {isImage(previewItem.mime_type, previewItem.file_name) ? (
                <img src={previewItem.file_url || ''} alt={previewItem.file_name} className="max-w-full max-h-[60vh] object-contain" />
              ) : isPdf(previewItem.mime_type, previewItem.file_name) ? (
                <iframe src={previewItem.file_url + '#toolbar=0'} title={previewItem.file_name} className="w-full h-[60vh] border-0" />
              ) : (
                <div className="text-center p-8"><File className="w-12 h-12 text-earth-300 mx-auto mb-3" /><p className="text-sm text-earth-500">Preview not available for this file type.</p></div>
              )}
            </div>
            {previewItem.description && <p className="text-sm text-earth-600">{previewItem.description}</p>}
          </div>
        </Modal>
      )}
    </div>
  );
}

function UploadModal({ onClose, onSaved, userId, beneficiaryId }: { onClose: () => void; onSaved: () => void; userId?: string; beneficiaryId?: string }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadMode, setUploadMode] = useState<'file' | 'url'>('file');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [form, setForm] = useState({ file_name: '', file_url: '', file_type: 'document' as EvidenceFileType, description: '', tags: '' });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isStudent = !!beneficiaryId;

  const handleFileSelect = (file: File) => {
    setSelectedFile(file);
    setForm((prev) => ({
      ...prev,
      file_name: prev.file_name || file.name,
      file_type: inferFileType(file),
    }));
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    if (!beneficiaryId) { setError('Beneficiary ID required'); setSaving(false); return; }

    let fileUrl = form.file_url;
    let filePath: string | null = null;
    let mimeType: string | null = null;
    let fileSize: number | null = null;

    if (uploadMode === 'file') {
      if (!selectedFile) { setError('Please select a file to upload'); setSaving(false); return; }
      const storagePath = `evidence/${beneficiaryId}/${Date.now()}-${selectedFile.name.replace(/\s/g, '_')}`;
      const { error: uploadError } = await supabase.storage.from('attachments').upload(storagePath, selectedFile);
      if (uploadError) { setError(uploadError.message); setSaving(false); return; }
      const { data: { publicUrl } } = supabase.storage.from('attachments').getPublicUrl(storagePath);
      fileUrl = publicUrl;
      filePath = storagePath;
      mimeType = selectedFile.type;
      fileSize = selectedFile.size;
    } else {
      if (!form.file_url) { setError('File URL is required'); setSaving(false); return; }
    }

    const { error: err } = await supabase.from('evidence_library').insert({
      beneficiary_id: beneficiaryId,
      file_name: form.file_name,
      file_url: fileUrl,
      file_type: form.file_type,
      mime_type: mimeType,
      file_size: fileSize,
      description: form.description || null,
      tags: form.tags.split(',').map((s) => s.trim()).filter(Boolean),
      uploaded_by: userId || null,
    });
    if (err) { setError(err.message); setSaving(false); }
    else { await logAction({ userId, action: 'create', entityType: 'evidence_library', details: { file_name: form.file_name } }); onSaved(); }
  };

  return (
    <Modal open onClose={onClose} title="Upload Evidence" size="md">
      {error && <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Upload mode toggle */}
        <div className="flex gap-1 p-1 bg-earth-100 rounded-lg">
          <button type="button" onClick={() => setUploadMode('file')} className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-colors ${uploadMode === 'file' ? 'bg-white text-brand-700 shadow-sm' : 'text-earth-500'}`}>
            <Upload className="w-4 h-4 inline mr-1.5" /> Upload File
          </button>
          <button type="button" onClick={() => setUploadMode('url')} className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-colors ${uploadMode === 'url' ? 'bg-white text-brand-700 shadow-sm' : 'text-earth-500'}`}>
            <Link2 className="w-4 h-4 inline mr-1.5" /> Paste URL
          </button>
        </div>

        {uploadMode === 'file' ? (
          <div>
            <label className="label">Select File</label>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-all ${dragOver ? 'border-brand-400 bg-brand-50' : 'border-earth-200 hover:border-brand-300 hover:bg-earth-50'}`}
            >
              <input ref={fileInputRef} type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileSelect(f); }} />
              {selectedFile ? (
                <div className="space-y-1">
                  <FileText className="w-8 h-8 text-brand-500 mx-auto" />
                  <p className="text-sm font-medium text-earth-700">{selectedFile.name}</p>
                  <p className="text-xs text-earth-400">{(selectedFile.size / 1024).toFixed(1)} KB · {selectedFile.type || 'Unknown type'}</p>
                  <p className="text-xs text-brand-600">Click to change file</p>
                </div>
              ) : (
                <div className="space-y-1">
                  <Upload className="w-8 h-8 text-earth-300 mx-auto" />
                  <p className="text-sm text-earth-500">Drag and drop a file here, or click to browse</p>
                  <p className="text-xs text-earth-400">Images, videos, PDFs, documents, archives</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div><label className="label">File URL *</label><input required value={form.file_url} onChange={(e) => setForm({ ...form, file_url: e.target.value })} className="input" placeholder="https://..." /></div>
        )}

        <div><label className="label">File Name *</label><input required value={form.file_name} onChange={(e) => setForm({ ...form, file_name: e.target.value })} className="input" /></div>
        <div><label className="label">File Type</label><select value={form.file_type} onChange={(e) => setForm({ ...form, file_type: e.target.value as EvidenceFileType })} className="input">{Object.entries(EVIDENCE_TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div><label className="label">Description</label><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} /></div>
        <div><label className="label">Tags (comma-separated)</label><input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} className="input" placeholder="assignment, practical, project..." /></div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Uploading...' : 'Upload'}</button></div>
      </form>
    </Modal>
  );
}
