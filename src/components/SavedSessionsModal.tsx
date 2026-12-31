import { useState, useRef, useEffect, type ChangeEvent, type FormEvent } from 'react';
import { SavedSession } from '../types';
import {
  X,
  FolderPlus,
  Download,
  Upload,
  Search,
  Calendar,
  HelpCircle,
  CheckCircle2,
  Copy,
  Trash2,
  Sparkles,
  BookOpen,
  Volume2,
  FileCheck,
  Cloud,
  CloudUpload,
  CloudDownload,
  LogOut,
  Lock,
  Unlock,
  KeyRound,
  LogIn,
  ShieldCheck,
} from 'lucide-react';
import {
  getSavedSessions,
  deleteSession,
  duplicateSession,
  exportSessionsToJSON,
  importSessionsFromJSON,
  pushSessionsToCloud,
  pullSessionsFromCloud,
  getLastSyncTime,
  getStoredSyncKey,
  setStoredSyncKey,
} from '../utils/sessionStorage';
import {
  isCloudWriteUnlocked,
  verifyAndUnlockTeacherPin,
  setSchoolTeacherPin,
  lockTeacherWriteMode,
} from '../utils/adminGuard';
import { auth, signInWithGoogle, signOutUser, deleteSessionFromCloud } from '../lib/firebase';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { useSchool } from '../context/SchoolContext';
import { formatSessionClassSummary } from '../utils/gradeConfig';

interface SavedSessionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeSessionId?: string;
  onSelectSession: (session: SavedSession) => void;
  onSaveCurrentAsNew: () => void;
}

export default function SavedSessionsModal({
  isOpen,
  onClose,
  activeSessionId,
  onSelectSession,
  onSaveCurrentAsNew,
}: SavedSessionsModalProps) {
  const { school } = useSchool();
  const [sessions, setSessions] = useState<SavedSession[]>(() => getSavedSessions(school.schoolId));
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(() => auth.currentUser);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<number | null>(() => getLastSyncTime(school.schoolId));
  const [syncKeyInput, setSyncKeyInput] = useState(() => getStoredSyncKey(school.schoolId));
  const [writeUnlocked, setWriteUnlocked] = useState<boolean>(() =>
    isCloudWriteUnlocked(school.schoolId, Boolean(auth.currentUser && !auth.currentUser.isAnonymous))
  );
  const [showPinForm, setShowPinForm] = useState<'unlock' | 'change' | null>(null);
  const [pinValue, setPinValue] = useState('');
  const [pinError, setPinError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasGoogleUser = Boolean(currentUser && !currentUser.isAnonymous);

  useEffect(() => {
    setSessions(getSavedSessions(school.schoolId));
    setLastSyncTime(getLastSyncTime(school.schoolId));
    setSyncKeyInput(getStoredSyncKey(school.schoolId));
    setWriteUnlocked(isCloudWriteUnlocked(school.schoolId, hasGoogleUser));
    setShowPinForm(null);
    setPinValue('');
    setPinError('');
  }, [school.schoolId, isOpen, hasGoogleUser]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setCurrentUser(u);
      const isSignedInTeacher = Boolean(u && !u.isAnonymous);
      setWriteUnlocked(isCloudWriteUnlocked(school.schoolId, isSignedInTeacher));
    });
    return () => unsub();
  }, [school.schoolId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const refreshList = () => {
    setSessions(getSavedSessions(school.schoolId));
    setLastSyncTime(getLastSyncTime(school.schoolId));
  };

  const handleUnlockPinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPinError('');

    if (showPinForm === 'change') {
      try {
        await setSchoolTeacherPin(school.schoolId, pinValue);
        setWriteUnlocked(true);
        setShowPinForm(null);
        setPinValue('');
        setImportStatus('Đã cập nhật mã PIN giáo viên cho thiết bị này!');
        setTimeout(() => setImportStatus(null), 3500);
      } catch (err: any) {
        setPinError(err?.message || 'Mã PIN không hợp lệ.');
      }
      return;
    }

    const ok = await verifyAndUnlockTeacherPin(school.schoolId, pinValue);
    if (ok) {
      setWriteUnlocked(true);
      setShowPinForm(null);
      setPinValue('');
      setImportStatus('Đã mở khóa Chế độ Giáo viên — Thầy cô có thể đẩy dữ liệu và quản lý kho đám mây.');
      setTimeout(() => setImportStatus(null), 4000);
    } else {
      setPinError('Mã PIN chưa đúng. (Mặc định cho kênh VTS là vts2026 hoặc đăng nhập Google)');
    }
  };

  const handleGoogleTeacherSignIn = async () => {
    try {
      const u = await signInWithGoogle();
      if (u) {
        setCurrentUser(u);
        setWriteUnlocked(true);
        setShowPinForm(null);
        setImportStatus(`Đã đăng nhập giáo viên: ${u.email || u.displayName || 'Thành công'}`);
        setTimeout(() => setImportStatus(null), 4000);
      }
    } catch {
      setImportStatus('Không thể mở cửa sổ đăng nhập Google lúc này. Thầy cô có thể mở khóa bằng mã PIN giáo viên.');
      setTimeout(() => setImportStatus(null), 4500);
    }
  };

  const handleLockTeacherMode = () => {
    lockTeacherWriteMode(school.schoolId);
    setWriteUnlocked(isCloudWriteUnlocked(school.schoolId, hasGoogleUser));
    setImportStatus('Đã chuyển về Chế độ Trình chiếu (chỉ đọc đám mây để bảo vệ dữ liệu).');
    setTimeout(() => setImportStatus(null), 3500);
  };

  const handlePushToCloud = async () => {
    if (!writeUnlocked) {
      setShowPinForm('unlock');
      setImportStatus('Vui lòng mở khóa Chế độ Giáo viên trước khi ghi đè lên đám mây.');
      return;
    }
    setIsSyncing(true);
    setImportStatus('Đang tải dữ liệu chuyên đề lên đám mây riêng của trường...');
    try {
      const res = await pushSessionsToCloud(sessions, syncKeyInput, school.schoolId);
      setImportStatus(res.message);
      refreshList();
    } catch (e: any) {
      setImportStatus(`Lỗi đồng bộ: ${e.message}`);
    } finally {
      setIsSyncing(false);
      setTimeout(() => setImportStatus(null), 4500);
    }
  };

  const handlePullFromCloud = async () => {
    setIsSyncing(true);
    setImportStatus('Đang kết nối đám mây riêng để tải câu hỏi và chuyên đề...');
    try {
      const res = await pullSessionsFromCloud(syncKeyInput, school.schoolId, writeUnlocked);
      setImportStatus(res.message);
      if (res.success) {
        setSessions(res.sessions);
        setLastSyncTime(getLastSyncTime(school.schoolId));
      }
    } catch (e: any) {
      setImportStatus(`Lỗi tải đám mây: ${e.message}`);
    } finally {
      setIsSyncing(false);
      setTimeout(() => setImportStatus(null), 5000);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setCurrentUser(null);
    lockTeacherWriteMode(school.schoolId);
    setWriteUnlocked(isCloudWriteUnlocked(school.schoolId, false));
    setImportStatus('Đã đăng xuất và khóa chế độ ghi đám mây.');
    setTimeout(() => setImportStatus(null), 3000);
  };

  const filtered = sessions.filter((s) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      s.title.toLowerCase().includes(q) ||
      (s.description && s.description.toLowerCase().includes(q))
    );
  });

  const handleDelete = (id: string) => {
    const updated = deleteSession(id, school.schoolId);
    setSessions(updated);
    setDeleteConfirmId(null);
    if (writeUnlocked) {
      deleteSessionFromCloud(id, school.schoolId).catch(() => {});
    } else {
      setImportStatus('Đã xóa bản lưu trên máy này (dữ liệu gốc trên đám mây vẫn được bảo vệ).');
      setTimeout(() => setImportStatus(null), 3500);
    }
  };

  const handleDuplicate = (id: string) => {
    const updated = duplicateSession(id, school.schoolId);
    setSessions(updated);
  };

  const handleExport = () => {
    const jsonStr = exportSessionsToJSON(school.schoolId);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${school.shortCode}_Danh_Sach_Chuyen_De_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        const res = importSessionsFromJSON(content, school.schoolId);
        if (res.success) {
          refreshList();
          setImportStatus(`Đã nhập thành công ${res.count} chuyên đề mới!`);
          setTimeout(() => setImportStatus(null), 3500);
        } else {
          setImportStatus(`Lỗi: ${res.error || 'Không thể đọc file'}`);
          setTimeout(() => setImportStatus(null), 4000);
        }
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const formatDate = (timestamp: number) => {
    try {
      const d = new Date(timestamp);
      return d.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="saved-sessions-modal-title"
    >
      <div
        className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90dvh] flex flex-col overflow-hidden border border-slate-200 text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-red-700 via-red-600 to-rose-700 text-white p-4 sm:p-5 flex items-center justify-between shrink-0 shadow-md gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center border border-white/20 shadow-inner shrink-0">
              <BookOpen className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2
                id="saved-sessions-modal-title"
                className="text-lg sm:text-xl font-black tracking-tight text-white flex items-center gap-2 flex-wrap"
              >
                <span>Bộ Sưu Tập Chuyên Đề Sinh Hoạt</span>
                <span className="text-xs bg-amber-400 text-amber-950 font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  {school.fullName}
                </span>
              </h2>
              <p className="text-xs text-red-100 mt-0.5">
                Quản lý, lưu trữ và chọn sẵn nội dung sinh hoạt dưới cờ an toàn
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng kho chuyên đề"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition active:scale-95 shrink-0 cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Cloud Sync Status & Teacher Write Protection Bar */}
        <div className="bg-gradient-to-r from-sky-50 via-indigo-50 to-blue-50 border-b border-sky-200 px-4 sm:px-5 py-3 flex flex-col gap-2.5 text-xs">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-sky-600 text-white flex items-center justify-center shadow-sm shrink-0">
                <Cloud className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-black text-sky-950 text-sm">Đồng Bộ Đám Mây Riêng Biệt</span>
                  {writeUnlocked ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] border border-emerald-300">
                      <Unlock size={11} /> Chế độ Giáo viên (Đọc &amp; Ghi)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[11px] border border-amber-300">
                      <Lock size={11} /> Chế độ Trình chiếu (Bảo vệ dữ liệu gốc)
                    </span>
                  )}
                </div>
                <div className="text-slate-600 text-[11px] mt-1 flex items-center gap-2 flex-wrap">
                  <span className="flex items-center gap-1.5">
                    Mã kênh:
                    <input
                      type="text"
                      value={syncKeyInput}
                      readOnly={!writeUnlocked}
                      onChange={(e) => {
                        setSyncKeyInput(e.target.value);
                        setStoredSyncKey(e.target.value, school.schoolId);
                      }}
                      className={`px-2 py-0.5 border rounded-md font-mono text-[11px] w-40 font-bold ${
                        writeUnlocked
                          ? 'bg-white border-slate-300 text-indigo-900'
                          : 'bg-slate-100 border-slate-200 text-slate-600 cursor-not-allowed'
                      }`}
                      placeholder="Mã kênh đồng bộ"
                    />
                  </span>
                  {lastSyncTime && (
                    <span className="text-slate-500">
                      • Đồng bộ gần nhất: {new Date(lastSyncTime).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto flex-wrap justify-end">
              <button
                type="button"
                onClick={handlePullFromCloud}
                disabled={isSyncing}
                className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center gap-1.5 shadow-xs transition active:scale-95 disabled:opacity-50 cursor-pointer"
                title="Tải chuyên đề mới nhất từ đám mây về máy này"
              >
                <CloudDownload size={14} className={isSyncing ? 'animate-bounce' : ''} />
                <span>Tải Về</span>
              </button>

              {writeUnlocked ? (
                <>
                  <button
                    type="button"
                    onClick={handlePushToCloud}
                    disabled={isSyncing}
                    className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold flex items-center gap-1.5 shadow-xs transition active:scale-95 disabled:opacity-50 cursor-pointer"
                    title="Đẩy dữ liệu chuyên đề từ máy tính này lên đám mây"
                  >
                    <CloudUpload size={14} className={isSyncing ? 'animate-spin' : ''} />
                    <span>Đẩy Lên Đám Mây</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowPinForm(showPinForm === 'change' ? null : 'change')}
                    className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold flex items-center gap-1 cursor-pointer"
                    title="Đặt mã PIN giáo viên mới cho thiết bị này"
                  >
                    <KeyRound size={13} />
                    <span>Đổi PIN</span>
                  </button>

                  {!hasGoogleUser && (
                    <button
                      type="button"
                      onClick={handleLockTeacherMode}
                      className="px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 font-bold flex items-center gap-1 cursor-pointer"
                      title="Khóa lại chế độ ghi đám mây"
                    >
                      <Lock size={13} />
                      <span>Khóa</span>
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setShowPinForm(showPinForm === 'unlock' ? null : 'unlock')}
                    className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                    title="Mở khóa quyền chỉnh sửa & đẩy dữ liệu đám mây bằng mã PIN giáo viên"
                  >
                    <KeyRound size={14} />
                    <span>Mở khóa Giáo viên</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleGoogleTeacherSignIn}
                    className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold flex items-center gap-1 cursor-pointer"
                    title="Đăng nhập tài khoản Google của giáo viên"
                  >
                    <LogIn size={13} />
                    <span>Google</span>
                  </button>
                </>
              )}

              {hasGoogleUser && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold transition flex items-center gap-1 cursor-pointer"
                  title="Đăng xuất tài khoản Google"
                >
                  <LogOut size={13} />
                  <span>Đăng xuất</span>
                </button>
              )}
            </div>
          </div>

          {/* Inline Teacher PIN Unlock / Change Form */}
          {showPinForm && (
            <form
              onSubmit={handleUnlockPinSubmit}
              className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-white border border-amber-300 shadow-xs"
            >
              <ShieldCheck size={16} className="text-amber-600 shrink-0" />
              <span className="font-bold text-slate-800">
                {showPinForm === 'change'
                  ? 'Nhập mã PIN giáo viên mới (tối thiểu 4 ký tự):'
                  : 'Nhập mã PIN giáo viên để mở khóa quyền ghi đám mây:'}
              </span>
              <input
                type="password"
                value={pinValue}
                onChange={(e) => {
                  setPinValue(e.target.value);
                  setPinError('');
                }}
                placeholder={showPinForm === 'change' ? 'VD: 2026vts' : 'Nhập mã PIN...'}
                autoFocus
                className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-bold w-40 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
              <button
                type="submit"
                className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
              >
                {showPinForm === 'change' ? 'Lưu PIN' : 'Xác nhận'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPinForm(null);
                  setPinValue('');
                  setPinError('');
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
              >
                Hủy
              </button>
              {pinError && <span className="w-full text-rose-600 font-semibold">{pinError}</span>}
            </form>
          )}
        </div>

        {/* Action & Search Bar */}
        <div className="p-3.5 sm:p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between shrink-0">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm kiếm chuyên đề sinh hoạt..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white border border-slate-300 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500 shadow-2xs"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onSaveCurrentAsNew}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm rounded-2xl transition flex items-center gap-1.5 shadow-xs active:scale-95 cursor-pointer"
              title="Lưu các câu hỏi và cài đặt hiện tại thành một chuyên đề mới"
            >
              <FolderPlus size={15} /> <span>Lưu Chuyên Đề Mới</span>
            </button>

            <button
              type="button"
              onClick={handleExport}
              className="px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-xs sm:text-sm rounded-2xl transition flex items-center gap-1.5 shadow-2xs active:scale-95 cursor-pointer"
              title="Xuất file JSON sao lưu danh sách chuyên đề"
            >
              <Download size={15} /> <span>Sao Lưu JSON</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-xs sm:text-sm rounded-2xl transition flex items-center gap-1.5 shadow-2xs active:scale-95 cursor-pointer"
              title="Nhập file JSON đã lưu từ máy"
            >
              <Upload size={15} /> <span>Nhập JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={handleImportFile}
            />
          </div>
        </div>

        {/* Status notification */}
        {importStatus && (
          <div
            role="status"
            aria-live="polite"
            className="bg-emerald-50 text-emerald-800 border-b border-emerald-200 px-5 py-2 text-xs font-semibold flex items-center gap-2"
          >
            <FileCheck size={15} className="text-emerald-600 shrink-0" />
            <span>{importStatus}</span>
          </div>
        )}

        {/* Sessions List Scroll Area */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-3 custom-scrollbar">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-40 text-slate-400" />
              <p className="text-base font-semibold text-slate-600">Không tìm thấy chuyên đề sinh hoạt nào</p>
              <p className="text-xs text-slate-400 mt-1">
                Hãy tạo hoặc lưu các câu hỏi chuẩn bị trước để sử dụng cho buổi sinh hoạt!
              </p>
            </div>
          ) : (
            filtered.map((sess) => {
              const isActive = sess.id === activeSessionId;
              const isDeleting = deleteConfirmId === sess.id;
              const qCount = sess.questions?.length || 0;

              return (
                <div
                  key={sess.id}
                  className={`p-4 rounded-2xl border transition relative flex flex-col md:flex-row md:items-center justify-between gap-3.5 ${
                    isActive
                      ? 'bg-amber-50/60 border-amber-400 ring-2 ring-amber-300 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1.5">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-red-100 text-red-700 flex items-center gap-1">
                        <HelpCircle size={12} /> {qCount} câu hỏi
                      </span>
                      {sess.selectionMode === 'class_stt' ? (
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
                          {formatSessionClassSummary(sess.classConfig)}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800">
                          Học sinh theo danh sách
                        </span>
                      )}
                      {sess.voicePref && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 flex items-center gap-1">
                          <Volume2 size={11} /> {sess.voicePref}
                        </span>
                      )}
                      {sess.updatedAt && (
                        <span className="text-[11px] text-slate-400 flex items-center gap-1 ml-auto">
                          <Calendar size={11} /> Cập nhật: {formatDate(sess.updatedAt)}
                        </span>
                      )}
                    </div>

                    <h3 className="text-base sm:text-lg font-black text-slate-900 leading-snug flex items-center gap-2 flex-wrap">
                      <span>{sess.title}</span>
                      {isActive && (
                        <span className="inline-flex items-center gap-1 text-xs bg-amber-500 text-white font-bold px-2 py-0.5 rounded-md">
                          <CheckCircle2 size={12} /> Đang chọn
                        </span>
                      )}
                    </h3>

                    {sess.description && (
                      <p className="text-xs sm:text-sm text-slate-500 mt-1 line-clamp-2">
                        {sess.description}
                      </p>
                    )}

                    {sess.questions && sess.questions.length > 0 && (
                      <div className="mt-2 text-xs text-slate-600 bg-slate-50 rounded-xl p-2.5 border border-slate-100 space-y-1">
                        <p className="font-semibold text-slate-700">Ví dụ câu hỏi:</p>
                        <p className="truncate text-slate-600">• {sess.questions[0].question}</p>
                        {sess.questions[1] && (
                          <p className="truncate text-slate-600">• {sess.questions[1].question}</p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                    <button
                      type="button"
                      onClick={() => onSelectSession(sess)}
                      className={`px-4 py-2 rounded-2xl font-black text-xs sm:text-sm transition flex items-center gap-1.5 shadow-xs active:scale-95 whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-amber-500 hover:bg-amber-600 text-white'
                          : 'bg-red-600 hover:bg-red-700 text-white'
                      }`}
                    >
                      <Sparkles size={14} />
                      <span>{isActive ? 'Đang Nạp Sẵn' : 'Nạp Chuyên Đề Này'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDuplicate(sess.id)}
                      className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                      title="Nhân bản chuyên đề này"
                    >
                      <Copy size={16} />
                    </button>

                    {isDeleting ? (
                      <div className="flex items-center gap-1 bg-red-50 p-1 rounded-xl border border-red-200">
                        <span className="text-[11px] text-red-600 font-bold px-1">Xóa?</span>
                        <button
                          type="button"
                          onClick={() => handleDelete(sess.id)}
                          className="px-2 py-1 bg-red-600 text-white rounded-lg text-xs font-bold cursor-pointer"
                        >
                          Có
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(null)}
                          className="px-2 py-1 bg-slate-200 text-slate-700 rounded-lg text-xs font-bold cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmId(sess.id)}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition cursor-pointer"
                        title={
                          writeUnlocked
                            ? 'Xóa chuyên đề khỏi máy và đám mây'
                            : 'Xóa bản lưu cục bộ (dữ liệu đám mây đang được bảo vệ)'
                        }
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-3.5 bg-slate-100 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>
            Tổng số: <strong>{sessions.length} chuyên đề</strong> đã lưu trên trình duyệt
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-xl transition cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
