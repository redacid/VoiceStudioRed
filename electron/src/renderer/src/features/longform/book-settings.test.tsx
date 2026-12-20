import { fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import '@/i18n';
import { apiJson } from '@/lib/api/client';
import { blankLongformDraft } from './longform-session';
import { BookSettings } from './book-settings';

vi.mock('@/lib/api/client', async (original) => ({
  ...(await original<typeof import('@/lib/api/client')>()),
  apiJson: vi.fn(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function selectCover(file: File) {
  const onChange = vi.fn();
  const onBusy = vi.fn();
  const props = { disabled: false, pronunciation: false, onChange, onBusy };
  const draft = blankLongformDraft();
  const view = render(<BookSettings {...props} draft={draft} />);
  fireEvent.change(view.container.querySelector('input[type=file]')!, {
    target: { files: [file] },
  });
  return { onChange, onBusy, view, props, draft };
}

it.each(['text/html', 'image/svg+xml', 'image/png'])(
  'rejects invalid cover data (%s)',
  async (type) => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('invalid image')));
    const { onBusy, onChange } = selectCover(new File(['not an image'], 'cover.png', { type }));
    await waitFor(() => expect(onBusy).toHaveBeenLastCalledWith(false));
    expect(createImageBitmap).toHaveBeenCalledTimes(type === 'image/png' ? 1 : 0);
    expect(apiJson).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  },
);

it('rejects oversized covers before decoding', async () => {
  vi.stubGlobal('createImageBitmap', vi.fn());
  const file = new File(['fixture'], 'large.png', { type: 'image/png' });
  Object.defineProperty(file, 'size', { value: 8 * 1024 * 1024 + 1 });
  const { onBusy } = selectCover(file);
  await waitFor(() => expect(onBusy).toHaveBeenLastCalledWith(false));
  expect(createImageBitmap).not.toHaveBeenCalled();
  expect(apiJson).not.toHaveBeenCalled();
});

it.each(['image/png', 'image/jpeg'])('previews decoded pixels for %s', async (type) => {
  const bitmap = { width: 480, height: 640, close: vi.fn() };
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(bitmap));
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage,
  } as unknown as CanvasRenderingContext2D);
  const png = 'data:image/png;base64,AA==';
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(png);
  vi.mocked(apiJson).mockResolvedValue({ path: '/covers/book' });
  const file = new File(['fixture'], type === 'image/png' ? 'book.png' : 'book.jpg', { type });
  const { onChange, view, props, draft } = selectCover(file);
  await waitFor(() => expect(onChange).toHaveBeenCalledOnce());
  expect(bitmap.close).toHaveBeenCalledOnce();
  expect(drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 192, 256);
  view.rerender(<BookSettings {...props} draft={{ ...draft, ...onChange.mock.calls[0][0] }} />);
  expect(view.container.querySelector('img')).toHaveAttribute('src', png);
});
