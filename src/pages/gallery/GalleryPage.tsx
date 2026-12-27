import React, { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FolderPlus, Heart, Plus, Trash2, Upload } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { formatViDate } from '@/utils/date';
import { createSignedUrl, uploadPrivateFile, validateMediaFile } from '@/utils/media';
import { PrivateImage } from '@/components/common/PrivateImage';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import type { Album, PhotoItem } from '@/types/database';

export const GalleryPage: React.FC = () => {
  const { user, couple } = useAuthStore();
  const { addToast } = useUiStore();
  const queryClient = useQueryClient();

  const [selectedAlbum, setSelectedAlbum] = useState<string>('all');
  const [albumModal, setAlbumModal] = useState(false);
  const [albumTitle, setAlbumTitle] = useState('');
  const [uploading, setUploading] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<PhotoItem | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const coupleId = couple?.id;

  const { data: albums = [] } = useQuery({
    queryKey: ['albums', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('albums')
        .select('*')
        .eq('couple_id', coupleId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data as Album[]) ?? [];
    },
  });

  const { data: photos = [] } = useQuery({
    queryKey: ['photos', coupleId, selectedAlbum],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      let query = supabase
        .from('photos')
        .select('*')
        .eq('couple_id', coupleId!)
        .order('created_at', { ascending: false })
        .limit(60);
      if (selectedAlbum !== 'all') {
        query = query.eq('album_id', selectedAlbum);
      }
      const { data, error } = await query;
      if (error) throw error;
      return (data as PhotoItem[]) ?? [];
    },
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !user || !coupleId) return;

    setUploading(true);
    try {
      for (const file of files) {
        const err = validateMediaFile(file, 'image');
        if (err) {
          addToast({ title: err, variant: 'error' });
          continue;
        }
        const uploaded = await uploadPrivateFile({
          bucket: 'couple-media',
          folder: coupleId,
          file,
          compress: true,
        });
        await supabase.from('photos').insert({
          couple_id: coupleId,
          album_id: selectedAlbum === 'all' ? null : selectedAlbum,
          uploader_id: user.id,
          storage_path: uploaded.path,
          file_size: uploaded.size,
          mime_type: uploaded.mimeType,
        });
      }
      queryClient.invalidateQueries({ queryKey: ['photos', coupleId] });
      addToast({ title: 'Đã tải ảnh lên kho kỷ niệm!', variant: 'love' });
    } catch (err) {
      addToast({ title: 'Lỗi tải ảnh', description: (err as Error).message, variant: 'error' });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleCreateAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !coupleId || !albumTitle.trim()) return;
    await supabase.from('albums').insert({
      couple_id: coupleId,
      created_by: user.id,
      title: albumTitle.trim(),
    });
    setAlbumTitle('');
    setAlbumModal(false);
    queryClient.invalidateQueries({ queryKey: ['albums', coupleId] });
  };

  const toggleFavorite = async (photo: PhotoItem) => {
    await supabase.from('photos').update({ is_favorite: !photo.is_favorite }).eq('id', photo.id);
    queryClient.invalidateQueries({ queryKey: ['photos', coupleId] });
  };

  const handleDownload = async (photo: PhotoItem) => {
    const url = await createSignedUrl('couple-media', photo.storage_path, 120);
    if (url) window.open(url, '_blank');
  };

  const handleDelete = async (photo: PhotoItem) => {
    await supabase.storage.from('couple-media').remove([photo.storage_path]);
    await supabase.from('photos').delete().eq('id', photo.id);
    queryClient.invalidateQueries({ queryKey: ['photos', coupleId] });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Thư viện kỷ niệm</h1>
          <p className="text-xs text-slate-500">Lưu trữ ảnh riêng tư với Signed URL bảo mật</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => setAlbumModal(true)}>
            <FolderPlus className="h-4 w-4" />
            Album
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleUpload}
          />
          <Button size="sm" loading={uploading} onClick={() => fileRef.current?.click()}>
            <Upload className="h-4 w-4" />
            Tải ảnh
          </Button>
        </div>
      </div>

      {/* Album Filter Pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          onClick={() => setSelectedAlbum('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-medium shrink-0 border ${
            selectedAlbum === 'all'
              ? 'bg-fern-600 text-white border-fern-600'
              : 'bg-white dark:bg-[#151917] border-[#e8eae6] dark:border-[#232926]'
          }`}
        >
          Tất cả ảnh
        </button>
        {albums.map((a) => (
          <button
            key={a.id}
            onClick={() => setSelectedAlbum(a.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium shrink-0 border ${
              selectedAlbum === a.id
                ? 'bg-fern-600 text-white border-fern-600'
                : 'bg-white dark:bg-[#151917] border-[#e8eae6] dark:border-[#232926]'
            }`}
          >
            {a.title}
          </button>
        ))}
      </div>

      {/* Masonry / Grid */}
      <div className="columns-2 sm:columns-3 gap-3 space-y-3">
        {photos.map((photo) => (
          <div
            key={photo.id}
            className="break-inside-avoid relative group rounded-2xl overflow-hidden border border-[#e8eae6] dark:border-[#232926] bg-white dark:bg-[#151917]"
          >
            <button
              type="button"
              onClick={() => setLightboxPhoto(photo)}
              className="w-full block text-left"
            >
              <PrivateImage
                bucket="couple-media"
                path={photo.storage_path}
                alt={photo.caption || 'Ảnh kỷ niệm'}
                className="w-full object-cover hover:scale-[1.02] transition-transform"
              />
            </button>
            <div className="p-2 flex items-center justify-between text-xs">
              <button
                onClick={() => toggleFavorite(photo)}
                className="flex items-center gap-1 text-slate-500 hover:text-rose-500"
              >
                <Heart
                  className={`h-4 w-4 ${photo.is_favorite ? 'text-rose-500 fill-rose-500' : ''}`}
                />
              </button>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleDownload(photo)}
                  className="p-1 text-slate-400 hover:text-fern-600"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => handleDelete(photo)}
                  className="p-1 text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {photos.length === 0 && (
        <Card className="text-center py-12 text-sm text-slate-500">
          Chưa có ảnh nào trong album này. Nhấn "Tải ảnh" để lưu kỷ niệm đầu tiên!
        </Card>
      )}

      <Modal open={albumModal} onClose={() => setAlbumModal(false)} title="Tạo album mới">
        <form onSubmit={handleCreateAlbum} className="space-y-3">
          <Input
            label="Tên album"
            required
            placeholder="Chuyến đi Đà Lạt, Kỷ niệm 1 năm..."
            value={albumTitle}
            onChange={(e) => setAlbumTitle(e.target.value)}
          />
          <Button type="submit" className="w-full">
            <Plus className="h-4 w-4" />
            Tạo album
          </Button>
        </form>
      </Modal>

      <Modal
        open={Boolean(lightboxPhoto)}
        onClose={() => setLightboxPhoto(null)}
        title={lightboxPhoto ? formatViDate(lightboxPhoto.created_at) : undefined}
      >
        {lightboxPhoto && (
          <div className="space-y-3">
            <PrivateImage
              bucket="couple-media"
              path={lightboxPhoto.storage_path}
              alt={lightboxPhoto.caption || 'Ảnh kỷ niệm'}
              className="w-full max-h-[65vh] object-contain rounded-2xl bg-black/5"
            />
            {lightboxPhoto.caption && (
              <p className="text-sm text-slate-600 dark:text-slate-300">{lightboxPhoto.caption}</p>
            )}
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="secondary" onClick={() => handleDownload(lightboxPhoto)}>
                <Download className="h-4 w-4" />
                Tải về
              </Button>
              <Button
                size="sm"
                variant="soft"
                onClick={() => {
                  toggleFavorite(lightboxPhoto);
                  setLightboxPhoto(null);
                }}
              >
                <Heart className="h-4 w-4 fill-rose-500" />
                Yêu thích
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
