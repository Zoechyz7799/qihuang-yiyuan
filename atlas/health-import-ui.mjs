import { healthCsvHeader, parseHealthFile, saveHealthImport } from './health-import.mjs?v=health-journal';

const appleExport = 'https://support.apple.com/zh-cn/guide/iphone/-iph5ede58c3d/ios';
const english = () => document.documentElement.lang.startsWith('en');
const t = (zh, en) => english() ? en : zh;
const dialog = document.createElement('dialog');
dialog.id = 'health-import-dialog';
dialog.setAttribute('aria-labelledby', 'health-import-title');
document.body.append(dialog);

function csvTemplate() {
  const url = URL.createObjectURL(new Blob([healthCsvHeader + '\r\n'], {type:'text/csv;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'qimai-health-template.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function openImport() {
  if (dialog.open) return;
  dialog.innerHTML = `
    <form class="health-import-form">
      <header class="health-import-head"><h2 id="health-import-title">${t('导入健康数据', 'Import health data')}</h2>
        <button class="inline-link" type="button" data-import-close aria-label="${t('关闭', 'Close')}">×</button></header>
      <p>${t('支持 Apple 健康导出的 ZIP、XML，以及其他设备的日汇总 CSV。文件在本机读取，只保存每日汇总。', 'Import an Apple Health ZIP or XML export, or a daily-summary CSV from another device. Files are processed here and only daily totals are saved.')}</p>
      <p><a href="${appleExport}" target="_blank" rel="noopener noreferrer">${t('查看 Apple 健康导出方法', 'How to export from Apple Health')}</a></p>
      <details class="health-csv-help"><summary>${t('CSV 格式与模板', 'CSV format and template')}</summary>
        <p>${t('日期用 YYYY-MM-DD，每行一天。可填步数、久坐分钟、睡眠小时、训练分钟。空白表示无记录。Apple 健康的久坐分钟可通过 CSV 补充。', 'Use YYYY-MM-DD and one row per day. Enter steps, sitting minutes, sleep hours, or workout minutes. Leave missing values blank. Add sitting minutes through CSV.')}</p>
        <code>${healthCsvHeader}</code>
        <button type="button" class="inline-link" data-import-template>${t('下载 CSV 模板', 'Download the CSV template')}</button>
      </details>
      <label class="health-import-file">${t('选择导出文件', 'Choose the export file')}
        <input type="file" name="healthFile" accept=".zip,.xml,.csv,application/zip,application/xml,text/xml,text/csv" required></label>
      <div class="dialog-actions"><button type="submit" class="ink-button">${t('导入文件', 'Import file')}</button></div>
      <p class="health-import-status" role="status"></p>
    </form>`;
  const form = dialog.querySelector('form');
  const fileInput = form.elements.healthFile;
  const submit = form.querySelector('[type="submit"]');
  const close = form.querySelector('[data-import-close]');
  const status = form.querySelector('[role="status"]');
  let loading = false;
  close.addEventListener('click', () => dialog.close());
  form.querySelector('[data-import-template]').addEventListener('click', csvTemplate);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const file = fileInput.files[0];
    if (loading || !file) return;
    loading = true;
    fileInput.disabled = submit.disabled = close.disabled = true;
    status.textContent = t('正在读取文件…', 'Reading the file…');
    try {
      const parsed = await parseHealthFile(file);
      saveHealthImport(parsed);
      const count = Object.keys(parsed.days).length;
      status.textContent = t(`已导入 ${count} 天。日历和周总结已更新。`, `Imported ${count} days and updated the calendar and weekly summary.`);
      fileInput.value = '';
      window.dispatchEvent(new CustomEvent('qimai-health-import'));
    } catch (error) {
      status.textContent = english() ? 'The file could not be imported. Check its format and try again.' : error.message;
    } finally {
      loading = false;
      fileInput.disabled = submit.disabled = close.disabled = false;
    }
  });
  dialog.showModal();
}

dialog.addEventListener('cancel', event => {
  if (dialog.querySelector('button[type="submit"]')?.disabled) event.preventDefault();
});
dialog.addEventListener('close', () => dialog.replaceChildren());
document.addEventListener('click', event => {
  if (!event.defaultPrevented && event.target.closest('[data-health-import]')) openImport();
});
