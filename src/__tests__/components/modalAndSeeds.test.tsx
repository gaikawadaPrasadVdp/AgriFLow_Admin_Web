import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Modal, useModalDialog } from '@/components/ui/Modal';
import SeedsInventoryView from '@/components/admin/SeedsInventoryView';
import ManagerProfileView from '@/components/admin/ManagerProfileView';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const mockCreateSeed = vi.fn().mockResolvedValue({ id: 'seed-new' });
const mockUpdateSeed = vi.fn().mockResolvedValue({ id: 'seed-1' });
const mockDeleteSeed = vi.fn().mockResolvedValue({});
const mockGetSeeds = vi.fn();
const mockUploadBase64 = vi.fn();

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (k: string, fallback?: string) => fallback || k,
    i18n: { language: 'en', changeLanguage: vi.fn() },
  }),
  initReactI18next: {
    type: '3rdParty',
    init: () => {},
  },
}));

vi.mock('react-hot-toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'sa-1', name: 'Super Admin', role: 'super_admin' },
    loading: false,
  }),
}));

vi.mock('@/services/adminService', () => ({
  default: {
    getSeeds: () => mockGetSeeds(),
    getWarehouses: () =>
      Promise.resolve([
        { id: 'wh-1', name: 'Central Warehouse A' },
        { id: 'wh-2', name: 'Kurnool Central Warehouse Hub With Long Name' },
      ]),
    createSeed: (data: any) => mockCreateSeed(data),
    updateSeed: (id: string, data: any) => mockUpdateSeed(id, data),
    deleteSeed: (id: string) => mockDeleteSeed(id),
  },
}));

vi.mock('@/services/storageService', () => ({
  default: {
    uploadBase64: (dataUrl: string, type: string) => mockUploadBase64(dataUrl, type),
  },
}));

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function ModalHarness({ isLoading = false }: { isLoading?: boolean }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [secondValue, setSecondValue] = useState('');
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open Test Modal
      </button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Spacebar Guard Modal"
        isLoading={isLoading}
      >
        <input
          aria-label="Modal Input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <input
          aria-label="Second Modal Input"
          value={secondValue}
          onChange={(e) => setSecondValue(e.target.value)}
        />
      </Modal>
    </div>
  );
}

function HookHarness() {
  const [open, setOpen] = useState(false);
  const { overlayProps, contentProps } = useModalDialog(open, () => setOpen(false));
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open Hook Modal
      </button>
      {open && (
        <div className="modal-overlay" data-testid="hook-overlay" {...overlayProps}>
          <div className="modal-content" data-testid="hook-content" {...contentProps}>
            <button type="button" onClick={() => setOpen(false)}>
              Header Close
            </button>
            <input aria-label="First Form Input" defaultValue="" />
          </div>
        </div>
      )}
    </div>
  );
}

describe('Modal Spacebar Protection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('moves initial focus into the first editable field and never closes on Spacebar', async () => {
    render(<ModalHarness />);

    const opener = screen.getByRole('button', { name: 'Open Test Modal' });
    opener.focus();
    fireEvent.click(opener);

    const dialog = screen.getByRole('dialog');
    const input = screen.getByLabelText('Modal Input');

    await waitFor(() => {
      expect(document.activeElement).toBe(input);
    });

    // Space keydown/keyup inside dialog input should keep dialog open
    fireEvent.keyDown(input, { key: ' ', code: 'Space' });
    fireEvent.keyUp(input, { key: ' ', code: 'Space' });
    fireEvent.change(input, { target: { value: 'hello world' } });
    expect(dialog).toBeInTheDocument();
    expect(input).toHaveValue('hello world');

    // Moving focus to second input and typing must NOT steal focus back to first input
    const secondInput = screen.getByLabelText('Second Modal Input');
    secondInput.focus();
    fireEvent.change(secondInput, { target: { value: 'second field text' } });
    await new Promise((r) => setTimeout(r, 30));
    expect(document.activeElement).toBe(secondInput);
    expect(secondInput).toHaveValue('second field text');

    // Escape key closes modal
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('ignores synthetic Spacebar backdrop clicks (detail === 0) and drag-out releases', async () => {
    render(<HookHarness />);

    fireEvent.click(screen.getByRole('button', { name: 'Open Hook Modal' }));
    const overlay = screen.getByTestId('hook-overlay');
    const content = screen.getByTestId('hook-content');
    const firstInput = screen.getByLabelText('First Form Input');

    // Focuses first form input rather than the top-right close button
    await waitFor(() => {
      expect(document.activeElement).toBe(firstInput);
    });

    // Synthetic keyboard click (detail === 0) on backdrop must NOT close
    fireEvent.click(overlay, { detail: 0 });
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    // Pointer press inside dialog content then release on backdrop must NOT close
    fireEvent.mouseDown(content);
    fireEvent.click(overlay, { detail: 1 });
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    // True pointer mousedown + click on backdrop closes modal
    fireEvent.mouseDown(overlay);
    fireEvent.click(overlay, { detail: 1 });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('SeedsInventoryView — Grades, Live Photo, Preview & Spacebar Guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSeeds.mockResolvedValue([
      {
        id: 'seed-1',
        name: 'Sona Masoori',
        variety: 'BPT-5204',
        crop_type: 'Rice',
        price_per_kg: 65,
        price_grade_a: 72,
        price_grade_b: 65,
        price_grade_c: null,
        stock_kg: 1200,
        on_hold_kg: 0,
        is_active: true,
        image_url: 'https://cdn.example.com/seeds/sona.jpg',
        warehouses: [],
      },
    ]);
    mockUploadBase64.mockResolvedValue({ url: 'https://cdn.example.com/seeds/captured.jpg' });
  });

  it('renders compact thumbnails, grade summary popover, and warehouse +N more popover', async () => {
    mockGetSeeds.mockResolvedValue([
      {
        id: 'seed-1',
        name: 'Sona Masoori',
        variety: 'BPT-5204',
        crop_type: 'Rice',
        description: 'High yield paddy variety with very long description text',
        price_per_kg: 65,
        price_grade_a: 72,
        price_grade_b: 65,
        price_grade_c: 55,
        stock_kg: 1200,
        on_hold_kg: 0,
        is_active: true,
        image_url: 'https://cdn.example.com/seeds/sona.jpg',
        warehouses: [
          { id: 'w1', name: 'Central Warehouse A' },
          { id: 'w2', name: 'Kurnool Central Warehouse Hub' },
          { id: 'w3', name: 'PM Warehouse 6594931' },
        ],
      },
      {
        id: 'seed-2',
        name: 'Single WH Seed',
        variety: 'V1',
        price_per_kg: 50,
        stock_kg: 800,
        on_hold_kg: 0,
        is_active: true,
        warehouses: [{ id: 'w1', name: 'Only Warehouse' }],
      },
      {
        id: 'seed-3',
        name: 'No WH Seed',
        variety: 'V2',
        price_per_kg: 40,
        stock_kg: 600,
        on_hold_kg: 0,
        is_active: false,
        warehouses: [],
      },
    ]);

    renderWithQuery(<SeedsInventoryView />);

    expect(await screen.findAllByText('Sona Masoori')).not.toHaveLength(0);
    expect(screen.getAllByAltText('Sona Masoori').length).toBeGreaterThan(0);

    // Compact grades: shows GA: ₹72 + "+2 more" button; clicking opens grade prices popover
    expect(screen.getAllByText('GA: ₹72').length).toBeGreaterThan(0);
    const gradeMoreBtns = screen.getAllByLabelText('View all 3 grade prices for Sona Masoori');
    fireEvent.click(gradeMoreBtns[0]);
    const gradeDialog = await screen.findByRole('dialog', { name: 'Grade prices for Sona Masoori' });
    expect(within(gradeDialog).getByText('Grade B')).toBeInTheDocument();
    expect(within(gradeDialog).getByText('₹65/kg')).toBeInTheDocument();
    expect(within(gradeDialog).getByText('Grade C')).toBeInTheDocument();

    // Compact warehouses: 0 -> Unassigned, 1 -> single pill, many -> 1 pill + "+2 more"
    expect(screen.getAllByText('Unassigned').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Only Warehouse').length).toBeGreaterThan(0);
    const whMoreBtns = screen.getAllByLabelText('View all 3 warehouses for Sona Masoori');
    fireEvent.click(whMoreBtns[0]);
    const whDialog = await screen.findByRole('dialog', { name: 'Warehouses for Sona Masoori' });
    expect(within(whDialog).getByText('Kurnool Central Warehouse Hub')).toBeInTheDocument();
    expect(within(whDialog).getByText('PM Warehouse 6594931')).toBeInTheDocument();

    // Escape closes popover
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Warehouses for Sona Masoori' })).not.toBeInTheDocument();
  });

  it('creates seed with selected Grade A/B prices and keeps modal open when pressing Spacebar', async () => {
    renderWithQuery(<SeedsInventoryView />);
    await screen.findAllByText('Sona Masoori');

    fireEvent.click(screen.getByRole('button', { name: 'add_seed' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    const nameInput = screen.getByPlaceholderText('e.g. Sona Masoori BPT-5204');
    fireEvent.keyDown(nameInput, { key: ' ', code: 'Space' });
    fireEvent.change(nameInput, { target: { value: 'RNR 15048 Paddy' } });

    // Modal must still be open after Spacebar
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    // Variety dropdown selection
    const varietySelect = screen.getByLabelText('variety');
    fireEvent.change(varietySelect, { target: { value: 'RNR-15048' } });

    // Searchable Warehouse multi-select: 0 -> 1 -> 2 -> close & reopen preserves selection
    const whTrigger = screen.getByRole('button', { name: 'Select warehouses' });
    expect(whTrigger).toHaveTextContent('Select warehouses...');
    fireEvent.click(whTrigger);
    fireEvent.change(screen.getByLabelText('Search warehouses'), { target: { value: 'Kurnool' } });
    expect(screen.queryByText('Central Warehouse A')).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Kurnool Central Warehouse Hub With Long Name'));
    expect(whTrigger).toHaveTextContent('Kurnool Central Warehouse Hub With Long Name');
    fireEvent.change(screen.getByLabelText('Search warehouses'), { target: { value: '' } });
    fireEvent.click(screen.getByLabelText('Central Warehouse A'));
    expect(whTrigger).toHaveTextContent('2 warehouses selected');
    // Close & reopen picker preserves selection
    fireEvent.click(whTrigger);
    expect(screen.queryByLabelText('Search warehouses')).not.toBeInTheDocument();
    fireEvent.click(whTrigger);
    expect(screen.getByLabelText('Central Warehouse A')).toBeChecked();
    expect(screen.getByLabelText('Kurnool Central Warehouse Hub With Long Name')).toBeChecked();
    fireEvent.click(whTrigger);

    const spinButtons = screen.getAllByRole('spinbutton');
    // spinButtons[0] = Base Price/kg, spinButtons[1] = Stock (Quintals)
    fireEvent.change(spinButtons[0], { target: { value: '70' } });
    fireEvent.change(spinButtons[1], { target: { value: '15' } });

    // Enable Grade A and Grade B
    const gradeACheckbox = screen.getByLabelText('Grade A') as HTMLInputElement;
    const gradeBCheckbox = screen.getByLabelText('Grade B') as HTMLInputElement;
    fireEvent.click(gradeACheckbox);
    fireEvent.click(gradeBCheckbox);

    const enabledGradeInputs = screen.getAllByPlaceholderText('₹ / kg');
    expect(enabledGradeInputs).toHaveLength(2);
    fireEvent.change(enabledGradeInputs[0], { target: { value: '78' } });
    fireEvent.change(enabledGradeInputs[1], { target: { value: '70' } });

    fireEvent.click(screen.getByRole('button', { name: 'save_seed' }));

    await waitFor(() => {
      expect(mockCreateSeed).toHaveBeenCalledTimes(1);
    });

    expect(mockCreateSeed).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'RNR 15048 Paddy',
        variety: 'RNR-15048',
        price_per_kg: 70,
        price_grade_a: 78,
        price_grade_b: 70,
        price_grade_c: null,
        stock_kg: 1500,
        warehouse_ids: expect.arrayContaining(['wh-1', 'wh-2']),
      })
    );
  });

  it('supports Take Live Photo stream capture with instant image preview', async () => {
    const stopTrack = vi.fn();
    const fakeStream = {
      getTracks: () => [{ stop: stopTrack }],
    } as unknown as MediaStream;

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue(fakeStream),
      },
    });

    const playSpy = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const drawImageSpy = vi.fn();
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({ drawImage: drawImageSpy } as unknown as CanvasRenderingContext2D);
    const toDataUrlSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
      .mockReturnValue('data:image/jpeg;base64,ZmFrZS1jYXB0dXJl');

    renderWithQuery(<SeedsInventoryView />);
    await screen.findAllByText('Sona Masoori');

    fireEvent.click(screen.getByRole('button', { name: 'add_seed' }));

    const takeLiveBtn = screen.getByRole('button', { name: 'Take Live Photo' });
    await act(async () => {
      fireEvent.click(takeLiveBtn);
    });

    expect(await screen.findByText('Position seed sample in frame')).toBeInTheDocument();

    const videoEl = document.querySelector('video') as HTMLVideoElement;
    Object.defineProperty(videoEl, 'videoWidth', { value: 640, configurable: true });
    Object.defineProperty(videoEl, 'videoHeight', { value: 480, configurable: true });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Capture Photo' }));
    });

    await waitFor(() => {
      expect(mockUploadBase64).toHaveBeenCalledWith(
        'data:image/jpeg;base64,ZmFrZS1jYXB0dXJl',
        'seed'
      );
    });

    const previewImg = await screen.findByAltText('Seed preview');
    expect(previewImg).toHaveAttribute('src', 'https://cdn.example.com/seeds/captured.jpg');
    expect(stopTrack).toHaveBeenCalled();

    playSpy.mockRestore();
    getContextSpy.mockRestore();
    toDataUrlSpy.mockRestore();
  });

  it('supports custom Other crop type and Maximum Order Quantity (Kg)', async () => {
    renderWithQuery(<SeedsInventoryView />);
    await screen.findAllByText('Sona Masoori');

    fireEvent.click(screen.getByRole('button', { name: 'add_seed' }));

    fireEvent.change(screen.getByPlaceholderText('e.g. Sona Masoori BPT-5204'), {
      target: { value: 'Foxtail Millet Fox-1' },
    });

    const cropSelect = screen.getByDisplayValue('-- Optional Crop Category --');
    fireEvent.change(cropSelect, { target: { value: '__other__' } });
    fireEvent.change(screen.getByPlaceholderText('Enter custom crop type'), {
      target: { value: 'Millets' },
    });

    const spinButtons = screen.getAllByRole('spinbutton');
    fireEvent.change(spinButtons[0], { target: { value: '95' } });
    fireEvent.change(spinButtons[1], { target: { value: '12' } });
    fireEvent.change(screen.getByLabelText('Maximum Order Quantity (Kg)'), {
      target: { value: '50' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'save_seed' }));

    await waitFor(() => {
      expect(mockCreateSeed).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Foxtail Millet Fox-1',
          crop_type: 'Millets',
          price_per_kg: 95,
          max_order_quantity_kg: 50,
          stock_kg: 1200,
        })
      );
    });
  });

  it('persists Notification Preferences toggles and renders legal links in ManagerProfileView', () => {
    localStorage.clear();
    render(<ManagerProfileView />);

    const lowStockCheckbox = screen.getByLabelText(/Low seed stock alerts/i) as HTMLInputElement;
    expect(lowStockCheckbox.checked).toBe(false);

    fireEvent.click(lowStockCheckbox);
    expect(lowStockCheckbox.checked).toBe(true);
    expect(localStorage.getItem('agriflow_pref_low_stock')).toBe('true');

    expect(screen.getByRole('link', { name: /Terms of Service/i })).toHaveAttribute('href', '/terms');
    expect(screen.getByRole('link', { name: /Privacy Policy/i })).toHaveAttribute('href', '/privacy');
  });
});
