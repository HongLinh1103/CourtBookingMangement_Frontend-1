// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { PersonalizedMatchFilters } from './PersonalizedMatchFilters';

const mocks = vi.hoisted(() => ({
  profile: vi.fn(),
  branchId: '00000000-0000-0000-0000-000000000001',
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@/features/branches/api/branch.query', () => ({
  useBranches: () => ({
    data: { branches: [{ id: mocks.branchId, name: 'Test branch', isActive: true }] },
  }),
}));
vi.mock('../hooks/usePlayerMatching', () => ({
  usePlayerMatchingProfile: mocks.profile,
  usePlayerMatchPreferences: () => ({}),
}));

afterEach(cleanup);

it('sets weights independently and requires a positive, in-range weight before searching', () => {
  mocks.profile.mockReturnValue({ data: { isMatchingEnabled: true } });
  render(
    <MemoryRouter>
      <PersonalizedMatchFilters isAuthenticated isSearching={false} onSearch={vi.fn()} />
    </MemoryRouter>,
  );
  const skill = 'playerMatch.scoring.weights.skill';
  const slider = screen.getByRole<HTMLInputElement>('slider', { name: skill });
  const number = screen.getByRole<HTMLInputElement>('spinbutton', { name: skill });
  const submit = screen.getByRole<HTMLButtonElement>('button', {
    name: 'playerMatch.scoring.search',
  });

  expect(screen.getAllByRole<HTMLInputElement>('slider').map((input) => input.value)).toEqual([
    '0', '0', '0', '0', '0',
  ]);
  expect(submit.disabled).toBe(true);
  expect(screen.getByRole('status').textContent).toContain('playerMatch.scoring.validation.weightTotal');
  expect(slider.step).toBe('1');
  fireEvent.change(slider, { target: { value: '5' } });
  expect(number.value).toBe('5');
  expect(screen.getByRole<HTMLInputElement>('slider', { name: 'playerMatch.scoring.weights.date' }).value).toBe('0');
  expect(submit.disabled).toBe(false);
  fireEvent.change(number, { target: { value: '7.25' } });
  expect(number.value).toBe('7.25');
  expect(slider.value).toBe('7');
  expect(submit.disabled).toBe(false);
  fireEvent.change(number, { target: { value: '11' } });
  expect(submit.disabled).toBe(true);
  expect(screen.getByRole('status').textContent).toContain('playerMatch.scoring.validation.weightRange');
  fireEvent.click(screen.getByRole('button', { name: 'playerMatch.scoring.resetWeights' }));
  expect(number.value).toBe('0');
  expect(submit.disabled).toBe(true);
});

it.each([
  { isError: true, error: { status: 404, code: 'PLAYER_MATCHING_PROFILE_REQUIRED' } },
  { data: { isMatchingEnabled: false } },
  { isLoading: true },
])('submits explicit search criteria with profile state %o', (profileState) => {
  mocks.profile.mockReturnValue(profileState);
  const search = vi.fn();
  render(
    <MemoryRouter>
      <PersonalizedMatchFilters isAuthenticated isSearching={false} onSearch={search} />
    </MemoryRouter>,
  );

  const submit = screen.getByRole('button', { name: 'playerMatch.scoring.search' });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'playerMatch.scoring.weights.skill' }), {
    target: { value: '10' },
  });
  fireEvent.click(submit);
  expect(search).toHaveBeenLastCalledWith({
    branchIds: [],
    genderPreference: 'BOTH',
    keyword: undefined,
    startTime: undefined,
    endTime: undefined,
    preferences: { dateWeight: 0, skillWeight: 10, timeWeight: 0, branchWeight: 0, genderWeight: 0 },
    saveAsDefault: false,
    page: 1,
    pageSize: 9,
  });

  for (const [label, value] of [
    ['keyword', '  Doubles  '],
    ['matchDate', '2026-12-04'],
    ['startTime', '18:00'],
    ['endTime', '20:00'],
    ['branch', mocks.branchId],
    ['skillLevel', 'ADVANCED'],
    ['genderPreference', 'BOTH'],
  ]) {
    fireEvent.change(screen.getByLabelText(`playerMatch.filters.${label}`), { target: { value } });
  }
  fireEvent.click(submit);
  expect(search).toHaveBeenLastCalledWith(
    expect.objectContaining({
      keyword: 'Doubles',
      matchDate: '2026-12-04',
      startTime: '18:00',
      endTime: '20:00',
      branchIds: [mocks.branchId],
      skillLevel: 'ADVANCED',
      genderPreference: 'BOTH',
    }),
  );
});
