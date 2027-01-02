import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { I18nProvider } from '@/i18n/context';
import {
  AdminStudioShell,
  PublicEntryShell,
  WorkbenchShell,
} from '@/components/shells';

afterEach(() => {
  cleanup();
});

describe('PublicEntryShell — SHELL-01 (L3-T02)', () => {
  it('renders header, main card, footer legal links, and switches locale between vi-VN and en-US', () => {
    render(
      <I18nProvider>
        <PublicEntryShell title="Đăng nhập" description="Cổng người học">
          <p>Auth form slot</p>
        </PublicEntryShell>
      </I18nProvider>,
    );

    const header = screen.getByRole('banner');
    const main = screen.getByRole('main');
    const footer = screen.getByRole('contentinfo');

    expect(within(header).getByText('GreenSpace 3D')).toBeTruthy();
    expect(within(main).getByText('Auth form slot')).toBeTruthy();

    const privacyLink = within(footer).getByRole('link', { name: 'Chính sách Quyền riêng tư' });
    const termsLink = within(footer).getByRole('link', { name: 'Điều khoản Sử dụng' });
    expect(privacyLink.getAttribute('href')).toBe('/privacy');
    expect(termsLink.getAttribute('href')).toBe('/terms');

    const localeButton = within(header).getByRole('button', { name: /^Chuyển ngôn ngữ:/ });
    expect(document.documentElement.lang).toBe('vi-VN');
    fireEvent.click(localeButton);
    expect(document.documentElement.lang).toBe('en-US');

    expect(within(footer).getByRole('link', { name: 'Privacy Policy' })).toBeTruthy();
    expect(within(footer).getByRole('link', { name: 'Terms of Use' })).toBeTruthy();
  });
});

describe('WorkbenchShell — SHELL-02 (L3-T02)', () => {
  it('renders semantic landmarks and encodes 3-band responsive layout classes with zero horizontal overflow', () => {
    const { container } = render(
      <I18nProvider initialLocale="en-US">
        <WorkbenchShell
          activeNav="spaces"
          graphicsTier="balanced"
          spaceSwitcher={<span>Rooftop A</span>}
          simulationClock={<span>Day 4 · 14:20</span>}
          spacesCount={{ count: 2, max: 8 }}
          telemetryPanel={<div data-testid="telemetry-content">Soil moisture 64%</div>}
        >
          <div>3D Canvas Viewport</div>
        </WorkbenchShell>
      </I18nProvider>,
    );

    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toContain('overflow-x-hidden');
    expect(root.className).toContain('bg-[var(--bg-canvas)]');

    const header = screen.getByRole('banner');
    expect(header.className).toContain('h-14');
    expect(within(header).getByText('Rooftop A')).toBeTruthy();
    expect(within(header).getByText('Day 4 · 14:20')).toBeTruthy();
    expect(within(header).getByText('Balanced')).toBeTruthy();

    const clockEl = within(header).getByText('Day 4 · 14:20').parentElement as HTMLElement;
    expect(clockEl.className).toContain('tabular-nums');

    const desktopNav = screen.getByRole('navigation', { name: 'Workbench navigation' });
    expect(desktopNav.className).toContain('lg:w-[64px]');
    expect(desktopNav.className).toContain('xl:w-[220px]');

    const spacesLink = within(desktopNav).getByRole('link', { name: 'Growing Spaces' });
    expect(spacesLink.getAttribute('title')).toBe('Growing Spaces');
    expect(spacesLink.getAttribute('aria-current')).toBe('page');

    const main = screen.getByRole('main');
    expect(main.className).toContain('min-w-0');
    expect(main.className).toContain('flex-1');
    expect(within(main).getByText('3D Canvas Viewport')).toBeTruthy();

    const aside = screen.getByRole('complementary', { name: 'Telemetry and care controls' });
    expect(aside.className).toContain('lg:w-[300px]');
    expect(aside.className).toContain('xl:w-[360px]');
    expect(aside.className).toContain('bg-[var(--bg-surface)]');

    const collapseBtn = within(aside).getByRole('button', { name: 'Collapse telemetry panel' });
    expect(collapseBtn.parentElement?.className).toContain('xl:hidden');
    expect(collapseBtn.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(collapseBtn);
    expect(within(aside).getByRole('button', { name: 'Expand telemetry panel' }).getAttribute('aria-expanded')).toBe(
      'false',
    );
  });

  it('provides >=44x44px mobile controls and closes mobile bottom drawer on Escape with focus restoration', () => {
    render(
      <I18nProvider initialLocale="en-US">
        <WorkbenchShell telemetryPanel={<p>Mobile telemetry drawer body</p>}>
          <div>Canvas</div>
        </WorkbenchShell>
      </I18nProvider>,
    );

    const mobileNav = screen.getByRole('navigation', { name: 'Mobile navigation' });
    const mobileLinks = within(mobileNav).getAllByRole('link');
    expect(mobileLinks.length).toBe(4);
    for (const link of mobileLinks) {
      expect(link.className).toContain('min-h-[44px]');
      expect(link.className).toContain('min-w-[44px]');
    }

    const drawerToggle = screen.getByRole('button', { name: 'Open telemetry panel' });
    expect(drawerToggle.className).toContain('min-h-[44px]');
    expect(drawerToggle.className).toContain('min-w-[44px]');
    expect(drawerToggle.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(drawerToggle);
    expect(drawerToggle.getAttribute('aria-expanded')).toBe('true');

    const drawer = screen.getByRole('region', { name: 'Telemetry and care controls' });
    expect(within(drawer).getByText('Mobile telemetry drawer body')).toBeTruthy();
    expect(screen.getAllByText('Mobile telemetry drawer body')).toHaveLength(1);

    const closeBtn = within(drawer).getByRole('button', { name: 'Close telemetry panel' });
    closeBtn.focus();
    expect(document.activeElement).toBe(closeBtn);

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(drawerToggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('region', { name: 'Telemetry and care controls' })).toBeNull();
    expect(document.activeElement).toBe(drawerToggle);
  });

  it('toggles locale inside workbench header', () => {
    render(
      <I18nProvider>
        <WorkbenchShell>
          <div>Canvas</div>
        </WorkbenchShell>
      </I18nProvider>,
    );

    expect(screen.getByRole('navigation', { name: 'Điều hướng bàn làm việc' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Chuyển ngôn ngữ:/ }));
    expect(screen.getByRole('navigation', { name: 'Workbench navigation' })).toBeTruthy();
  });
});

describe('AdminStudioShell — SHELL-03 (L3-T02)', () => {
  it('renders header, admin badge, return link, nav, tabular-nums KPI strip, main, and optional aside editor', () => {
    render(
      <I18nProvider initialLocale="en-US">
        <AdminStudioShell
          activeNav="catalog"
          kpis={[
            { id: 'published', label: 'Published Species', value: 24 },
            { id: 'completion', label: 'Scenario Completion', value: '78.5%' },
          ]}
          editorPanel={<div>Species editor form</div>}
        >
          <div>Catalog table</div>
        </AdminStudioShell>
      </I18nProvider>,
    );

    const header = screen.getByRole('banner');
    expect(within(header).getByText('Admin')).toBeTruthy();
    const backLink = within(header).getByRole('link', { name: 'Return to Workbench' });
    expect(backLink.getAttribute('href')).toBe('/spaces');

    const nav = screen.getByRole('navigation', { name: 'Admin studio navigation' });
    const catalogLink = within(nav).getByRole('link', { name: 'Botanical Catalog' });
    const auditLink = within(nav).getByRole('link', { name: 'Audit Log' });
    expect(catalogLink.getAttribute('href')).toBe('/admin/catalog');
    expect(catalogLink.getAttribute('aria-current')).toBe('page');
    expect(auditLink.getAttribute('href')).toBe('/admin/audit');

    const kpiRegion = screen.getByRole('region', { name: 'Anonymized learning KPIs' });
    const kpiValue = within(kpiRegion).getByText('78.5%');
    expect(kpiValue.className).toContain('tabular-nums');

    expect(within(screen.getByRole('main')).getByText('Catalog table')).toBeTruthy();
    expect(within(screen.getByRole('complementary')).getByText('Species editor form')).toBeTruthy();
  });

  it('omits aside when editorPanel is not provided and switches locale', () => {
    render(
      <I18nProvider>
        <AdminStudioShell activeNav="audit">
          <div>Audit table</div>
        </AdminStudioShell>
      </I18nProvider>,
    );

    expect(screen.queryByRole('complementary')).toBeNull();
    expect(screen.getByText('Quản trị viên')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Chuyển ngôn ngữ:/ }));
    expect(screen.getByText('Admin')).toBeTruthy();
  });
});

describe('DESIGN.md anti-slop invariants across SHELL-01..03', () => {
  it('avoids backdrop-blur glassmorphism and gradient classes and uses stable-hover-anchor', () => {
    const { container } = render(
      <I18nProvider initialLocale="en-US">
        <PublicEntryShell>
          <p>Public</p>
        </PublicEntryShell>
        <WorkbenchShell telemetryPanel={<p>Panel</p>}>
          <p>Main</p>
        </WorkbenchShell>
        <AdminStudioShell editorPanel={<p>Editor</p>}>
          <p>Admin</p>
        </AdminStudioShell>
      </I18nProvider>,
    );

    const html = container.innerHTML;
    expect(html).toContain('stable-hover-anchor');
    expect(html).toContain('border-[var(--border-hairline-color)]');
    expect(html).not.toMatch(/backdrop-blur/i);
    expect(html).not.toMatch(/bg-gradient/i);
    expect(html).not.toMatch(/linear-gradient/i);
  });
});
