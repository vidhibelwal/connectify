import { Camera, Trash2 } from 'lucide-react';
import { useRef } from 'react';
import toast from 'react-hot-toast';
import { prepareAvatar } from '../../utils/image';
import Avatar from './Avatar';

export default function AvatarPicker({ user, preview, onPick, onRemove }) {
  const input = useRef(null);
  const hasImage = preview ?? user?.avatar;

  const choose = async (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      onPick(await prepareAvatar(file));
    } catch (error) {
      toast.error(error.message);
    }
  };

  return (
    <div className="flex items-center gap-4">
      <Avatar user={user} src={preview} size="lg" />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-secondary" onClick={() => input.current.click()}>
          <Camera className="size-4" /> {hasImage ? 'Change photo' : 'Add photo'}
        </button>
        {hasImage ? (
          <button type="button" className="icon-btn" onClick={onRemove} aria-label="Remove photo">
            <Trash2 className="size-4" />
          </button>
        ) : null}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={choose} />
    </div>
  );
}
