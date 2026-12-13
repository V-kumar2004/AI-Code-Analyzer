/**
 * AI Code Analyzer & Learning Assistant - Frontend Logic
 * Integrates deterministic Python AST static analysis with interactive concept explanations.
 */

document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const codeInput = document.getElementById('code-input');
    const editorGutter = document.getElementById('editor-gutter');
    const lineCountEl = document.getElementById('line-count');
    const charCountEl = document.getElementById('char-count');
    const btnRun = document.getElementById('btn-run');
    const btnAnalyze = document.getElementById('btn-analyze');
    const btnLoadSample = document.getElementById('btn-load-sample');
    const btnClearCode = document.getElementById('btn-clear-code');
    const btnUploadFile = document.getElementById('btn-upload-file');
    const fileUploadInput = document.getElementById('file-upload-input');
    const btnExportReport = document.getElementById('btn-export-report');
    const btnThemeToggle = document.getElementById('btn-theme-toggle');
    const themeToggleLabel = document.getElementById('theme-toggle-label');
    const fileNameEl = document.querySelector('.editor-file-name');
    const editorWrapper = document.querySelector('.editor-wrapper');
    const languageSelect = document.getElementById('language-select');
    const modeSelect = document.getElementById('mode-select');
    const resultsBadge = document.getElementById('results-badge');
    const placeholderState = document.getElementById('placeholder-state');
    const resultsOutput = document.getElementById('results-output');
    const connectionIndicator = document.getElementById('connection-indicator');
    const backendStatusText = document.getElementById('backend-status-text');
    const tabBtnEditor = document.getElementById('tab-btn-editor');
    const tabBtnResults = document.getElementById('tab-btn-results');
    const mobileBadgeIndicator = document.getElementById('mobile-badge-indicator');
    const editorPanel = document.querySelector('.editor-panel');
    const resultsPanel = document.querySelector('.results-panel');

    const MOBILE_BREAKPOINT = 820;
    const API_BASE_URL = window.API_BASE_URL || 'http://localhost:8000';

    // Sample Python program for testing (from SRS Section 24)
    const samplePythonCode = `# Sample Python code (nested loops O(n²))
numbers = [1, 2, 3, 4, 5]

for i in range(len(numbers)):
    for j in range(len(numbers)):
        if numbers[i] == numbers[j]:
            print(numbers[i])
`;

    // State cache
    let currentAnalysisData = null;
    let currentRawCode = '';
    let highlightedLine = null;
    let issueLines = new Set();
    const defaultAnalyzeBtnHtml = btnAnalyze ? btnAnalyze.innerHTML : '';

    /**
     * Theme switcher (respects OS prefers-color-scheme by default)
     */
    function getEffectiveTheme() {
        const explicit = document.documentElement.getAttribute('data-theme');
        if (explicit === 'dark' || explicit === 'light') return explicit;
        return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }

    function syncThemeLabel() {
        if (!themeToggleLabel) return;
        const current = getEffectiveTheme();
        themeToggleLabel.textContent = current === 'dark' ? 'Light' : 'Dark';
        if (btnThemeToggle) {
            btnThemeToggle.setAttribute('aria-label', current === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
        }
    }

    try {
        const savedTheme = localStorage.getItem('code_analyzer_theme');
        if (savedTheme === 'light' || savedTheme === 'dark') {
            document.documentElement.setAttribute('data-theme', savedTheme);
        }
    } catch (_) {
        // Ignore storage errors in restricted environments
    }
    syncThemeLabel();

    if (btnThemeToggle) {
        btnThemeToggle.addEventListener('click', () => {
            const next = getEffectiveTheme() === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', next);
            try {
                localStorage.setItem('code_analyzer_theme', next);
            } catch (_) {
                // Ignore storage errors
            }
            syncThemeLabel();
        });
    }

    if (window.matchMedia) {
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncThemeLabel);
    }

    /**
     * Update line count, character count, and synchronized editor line-number gutter
     */
    function updateGutter(lineTotal) {
        if (!editorGutter) return;
        const count = Math.max(1, lineTotal);
        const frag = document.createDocumentFragment();
        for (let i = 1; i <= count; i++) {
            const span = document.createElement('span');
            span.textContent = String(i);
            if (highlightedLine === i) {
                span.className = 'is-highlighted';
            } else if (issueLines.has(i)) {
                span.className = 'has-issue';
            }
            frag.appendChild(span);
        }
        editorGutter.innerHTML = '';
        editorGutter.appendChild(frag);
        editorGutter.scrollTop = codeInput.scrollTop;
    }

    function updateCounters() {
        const text = codeInput.value;
        const charCount = text.length;
        const lineCount = text === '' ? 0 : text.split('\n').length;

        lineCountEl.textContent = `Lines: ${lineCount}`;
        charCountEl.textContent = `Chars: ${charCount}`;
        updateGutter(lineCount);
    }

    /**
     * Jump to and highlight a 1-based source line in the editor
     */
    function jumpToLine(lineNum) {
        const target = parseInt(lineNum, 10);
        if (!target || target < 1) return;

        const lines = codeInput.value.split('\n');
        const clampedLine = Math.min(target, lines.length);
        highlightedLine = clampedLine;

        let offset = 0;
        for (let i = 0; i < clampedLine - 1; i++) {
            offset += lines[i].length + 1;
        }
        const lineEnd = offset + lines[clampedLine - 1].length;

        if (window.innerWidth <= MOBILE_BREAKPOINT) {
            switchMobileTab('editor');
        }

        updateGutter(lines.length);
        codeInput.focus();
        codeInput.setSelectionRange(offset, lineEnd);

        const computed = window.getComputedStyle(codeInput);
        const lineHeight = parseFloat(computed.lineHeight) || 22;
        const desiredScroll = Math.max(0, (clampedLine - 3) * lineHeight);
        codeInput.scrollTop = desiredScroll;
        if (editorGutter) {
            editorGutter.scrollTop = codeInput.scrollTop;
        }
    }

    /**
     * Keep gutter vertical scroll locked with textarea scroll
     */
    codeInput.addEventListener('scroll', () => {
        if (editorGutter) {
            editorGutter.scrollTop = codeInput.scrollTop;
        }
    });

    /**
     * Support Tab indentation and Ctrl/Cmd + Enter shortcut to analyze
     */
    codeInput.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') {
            e.preventDefault();
            const start = codeInput.selectionStart;
            const end = codeInput.selectionEnd;

            codeInput.value = codeInput.value.substring(0, start) + '    ' + codeInput.value.substring(end);
            codeInput.selectionStart = codeInput.selectionEnd = start + 4;
            highlightedLine = null;
            updateCounters();
        } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            if (btnAnalyze && !btnAnalyze.disabled) {
                btnAnalyze.click();
            }
        }
    });

    codeInput.addEventListener('input', () => {
        highlightedLine = null;
        issueLines = new Set();
        updateCounters();
    });

    /**
     * Set results status pill label and semantic tone
     */
    function setResultsBadge(label, tone = 'neutral') {
        resultsBadge.textContent = label;
        resultsBadge.setAttribute('data-tone', tone);
    }

    function setMobileBadge(text) {
        if (!mobileBadgeIndicator) return;
        if (text) {
            mobileBadgeIndicator.textContent = text;
            mobileBadgeIndicator.classList.add('has-count');
        } else {
            mobileBadgeIndicator.textContent = '';
            mobileBadgeIndicator.classList.remove('has-count');
        }
    }

    /**
     * Load sample code
     */
    btnLoadSample.addEventListener('click', () => {
        codeInput.value = samplePythonCode;
        highlightedLine = null;
        issueLines = new Set();
        if (fileNameEl) fileNameEl.textContent = 'solution.py';
        updateCounters();
        codeInput.focus();
    });

    /**
     * Clear editor and restore empty state
     */
    btnClearCode.addEventListener('click', () => {
        codeInput.value = '';
        highlightedLine = null;
        issueLines = new Set();
        currentAnalysisData = null;
        currentRawCode = '';
        if (btnExportReport) btnExportReport.style.display = 'none';
        if (fileNameEl) fileNameEl.textContent = 'solution.py';
        updateCounters();
        placeholderState.style.display = 'flex';
        resultsOutput.style.display = 'none';
        resultsOutput.innerHTML = '';
        setResultsBadge('Ready', 'neutral');
        setMobileBadge('');
        switchMobileTab('editor');
        codeInput.focus();
    });

    /**
     * Mobile Tab Switcher (Editor vs Analysis Report on narrow viewports)
     */
    function switchMobileTab(target) {
        if (window.innerWidth > MOBILE_BREAKPOINT) {
            if (editorPanel) editorPanel.style.display = 'flex';
            if (resultsPanel) resultsPanel.style.display = 'flex';
            return;
        }

        if (target === 'editor') {
            if (editorPanel) editorPanel.style.display = 'flex';
            if (resultsPanel) resultsPanel.style.display = 'none';
            if (tabBtnEditor) tabBtnEditor.classList.add('active');
            if (tabBtnResults) tabBtnResults.classList.remove('active');
        } else {
            if (editorPanel) editorPanel.style.display = 'none';
            if (resultsPanel) resultsPanel.style.display = 'flex';
            if (tabBtnResults) tabBtnResults.classList.add('active');
            if (tabBtnEditor) tabBtnEditor.classList.remove('active');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }

    if (tabBtnEditor) {
        tabBtnEditor.addEventListener('click', () => switchMobileTab('editor'));
    }
    if (tabBtnResults) {
        tabBtnResults.addEventListener('click', () => switchMobileTab('results'));
    }

    window.addEventListener('resize', () => {
        if (window.innerWidth > MOBILE_BREAKPOINT) {
            if (editorPanel) editorPanel.style.display = 'flex';
            if (resultsPanel) resultsPanel.style.display = 'flex';
        } else if (tabBtnResults && tabBtnResults.classList.contains('active')) {
            switchMobileTab('results');
        } else {
            switchMobileTab('editor');
        }
    });

    /**
     * File Upload & Drag-and-Drop Handler (.py files)
     */
    function loadUserFile(file) {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            codeInput.value = event.target.result;
            highlightedLine = null;
            if (fileNameEl) {
                fileNameEl.textContent = file.name;
            }
            updateCounters();
            codeInput.focus();
        };
        reader.readAsText(file);
    }

    if (btnUploadFile && fileUploadInput) {
        btnUploadFile.addEventListener('click', () => {
            fileUploadInput.click();
        });

        fileUploadInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                loadUserFile(file);
                fileUploadInput.value = '';
            }
        });
    }

    if (editorWrapper) {
        ['dragenter', 'dragover'].forEach((name) => {
            editorWrapper.addEventListener(name, (e) => {
                e.preventDefault();
                e.stopPropagation();
                editorWrapper.classList.add('drag-over');
            }, false);
        });

        ['dragleave', 'drop'].forEach((name) => {
            editorWrapper.addEventListener(name, (e) => {
                e.preventDefault();
                e.stopPropagation();
                editorWrapper.classList.remove('drag-over');
            }, false);
        });

        editorWrapper.addEventListener('drop', (e) => {
            const dt = e.dataTransfer;
            if (dt && dt.files && dt.files.length > 0) {
                loadUserFile(dt.files[0]);
            }
        }, false);
    }

    /**
     * Helper to safely escape HTML entities to prevent XSS
     */
    function escapeHtml(text) {
        if (!text) return '';
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return String(text).replace(/[&<>"']/g, (m) => map[m]);
    }

    /**
     * Safely escape HTML and format inline `backtick` code spans
     */
    function formatInlineCode(text) {
        return escapeHtml(text).replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');
    }

    /**
     * Set button loading states
     */
    function setAnalyzeLoading(isLoading) {
        if (!btnAnalyze) return;
        if (isLoading) {
            btnAnalyze.disabled = true;
            if (btnRun) btnRun.disabled = true;
            btnAnalyze.innerHTML = `
                <span class="loading-spinner" aria-hidden="true"></span>
                <span>Analyzing...</span>
            `;
            setResultsBadge('Analyzing...', 'neutral');
        } else {
            btnAnalyze.disabled = false;
            if (btnRun) btnRun.disabled = false;
            btnAnalyze.innerHTML = defaultAnalyzeBtnHtml;
        }
    }

    /**
     * Display alert section for unsupported languages
     */
    function showUnsupportedLanguage(lang) {
        placeholderState.style.display = 'none';
        resultsOutput.style.display = 'flex';
        setResultsBadge('Unsupported language', 'warn');
        setMobileBadge('!');

        resultsOutput.innerHTML = `
            <div class="report-section report-verdict-warn">
                <div class="section-row-between">
                    <h3 class="section-title">Language not supported yet</h3>
                    <span class="badge-pill badge-pill-warning">Python only</span>
                </div>
                <p class="section-subtitle">
                    You selected <strong>${escapeHtml(lang.toUpperCase())}</strong>. Version 1 analyzes Python (.py) source code. Switch Language back to Python to continue.
                </p>
            </div>
        `;
    }

    /**
     * Display helpful prompt when code input is empty
     */
    function showEmptyInputMessage() {
        placeholderState.style.display = 'none';
        resultsOutput.style.display = 'flex';
        setResultsBadge('Empty input', 'warn');
        setMobileBadge('!');

        resultsOutput.innerHTML = `
            <div class="report-section report-verdict-warn">
                <div class="section-row-between">
                    <h3 class="section-title">No source code entered</h3>
                    <span class="badge-pill badge-pill-warning">Action needed</span>
                </div>
                <p class="section-subtitle">
                    Paste Python code into the editor on the left, drop a <code>.py</code> file, or choose <strong>Load Sample</strong> to run a test snippet.
                </p>
            </div>
        `;
    }

    /**
     * Generate HTML snippet for Program Output Section (when available)
     */
    function buildExecutionOutputHtml(exec) {
        if (!exec) return '';

        const isSuccess = exec.status === 'success';
        const isTimeout = exec.status === 'timeout';
        const isRuntimeError = exec.status === 'runtime_error';

        let badgeClass = 'badge-pill-success';
        let badgeText = `Exit 0 (${exec.execution_time_ms} ms)`;
        if (isRuntimeError) {
            badgeClass = 'badge-pill-danger';
            badgeText = `Exit ${exec.exit_code} (Error)`;
        } else if (isTimeout) {
            badgeClass = 'badge-pill-warning';
            badgeText = 'Timed out (>3s)';
        }

        let outputContent = '';
        let preClass = 'terminal-console-pre';
        if (isSuccess) {
            if (exec.stdout && exec.stdout.trim()) {
                outputContent = escapeHtml(exec.stdout);
            } else {
                outputContent = '(Program finished with no printed output)';
                preClass += ' is-empty';
            }
        } else if (isRuntimeError) {
            preClass += ' has-error';
            const errorText = (exec.stderr || exec.stdout || 'Runtime error occurred.').trim();
            outputContent = escapeHtml(errorText);
        } else if (isTimeout) {
            preClass += ' has-error';
            outputContent = escapeHtml(exec.stderr || 'Execution exceeded 3.0s time limit.');
        }

        return `
            <div class="report-section">
                <div class="section-row-between">
                    <h3 class="section-title">Program output (stdout)</h3>
                    <div class="issue-badges-row">
                        <span class="badge-pill ${badgeClass}">${badgeText}</span>
                        <span class="location-badge">Isolated sandbox</span>
                    </div>
                </div>
                <div class="terminal-console-box">
                    <div class="terminal-console-header">
                        <span class="terminal-title">python solution.py: output</span>
                    </div>
                    <pre class="${preClass}"><code>${outputContent}</code></pre>
                </div>
            </div>
        `;
    }

    /**
     * Display comprehensive analysis results from the backend
     */
    function displayAnalysisResults(data, rawCode) {
        currentAnalysisData = data;
        currentRawCode = rawCode;

        placeholderState.style.display = 'none';
        resultsOutput.style.display = 'flex';
        if (btnExportReport) btnExportReport.style.display = 'inline-flex';

        const linesCount = rawCode.split('\n').length;
        const isStudentMode = modeSelect.value === 'student';
        issueLines = new Set();

        // Case 1: Syntax Error
        if (data.syntax && !data.syntax.is_valid) {
            setResultsBadge('Syntax error', 'error');
            setMobileBadge('1');

            const err = data.syntax;
            const lineNum = err.line ? parseInt(err.line, 10) : null;
            const lineText = lineNum ? `Line ${lineNum}` : 'Unknown line';
            const colText = err.column ? `, Col ${err.column}` : '';
            const errorClass = err.error_type || 'SyntaxError';

            if (lineNum) {
                highlightedLine = lineNum;
                issueLines.add(lineNum);
                updateGutter(linesCount);
            }

            let snippetHtml = '';
            if (err.details) {
                let pointer = '';
                if (err.column && err.column > 0) {
                    pointer = '\n' + ' '.repeat(Math.max(0, err.column - 1)) + '^';
                }
                snippetHtml = `
                    <div class="code-error-box">
                        <div class="code-error-header">Offending line</div>
                        <pre class="code-error-pre"><code>${escapeHtml(err.details)}${pointer ? `<span class="code-error-pointer">${pointer}</span>` : ''}</code></pre>
                    </div>
                `;
            }

            const locationControl = lineNum
                ? `<button type="button" class="line-jump-btn" data-line="${lineNum}" title="Jump to line ${lineNum} in editor">${lineText}${colText}</button>`
                : `<span class="location-badge">${lineText}${colText}</span>`;

            resultsOutput.innerHTML = `
                <div class="report-section report-verdict-error">
                    <div class="section-row-between">
                        <h3 class="section-title">${escapeHtml(errorClass)} detected</h3>
                        ${locationControl}
                    </div>
                    <p class="section-subtitle">Python could not parse this code into an abstract syntax tree.</p>
                </div>
                <div class="report-section">
                    <div class="error-message-box">
                        <strong>Parser message:</strong> ${escapeHtml(err.message)}
                    </div>
                    ${snippetHtml}
                    <p class="error-help-hint">
                        <strong>Next step:</strong> Inspect line ${err.line || 'indicated'} for missing colons (<code>:</code>), mismatched indentation, unclosed quotes, or missing parentheses <code>()</code>.
                    </p>
                </div>
            `;
            attachLineJumpListeners();
            return;
        }

        // Case 2: Syntax is Valid -> Render Structured Report
        const issuesList = Array.isArray(data.issues) ? data.issues : [];
        issuesList.forEach((item) => {
            const ln = item && item.line ? parseInt(item.line, 10) : null;
            if (ln) issueLines.add(ln);
        });
        highlightedLine = null;
        updateGutter(linesCount);

        const totalIssues = issuesList.length;
        const warningsCount = issuesList.filter((i) => i.severity === 'warning' || i.severity === 'security').length;
        const suggestionsCount = issuesList.filter((i) => i.severity === 'suggestion').length;

        if (totalIssues === 0) {
            setResultsBadge('Clean code', 'ok');
            setMobileBadge('0');
        } else if (warningsCount > 0 && suggestionsCount > 0) {
            setResultsBadge(`${warningsCount} warning${warningsCount > 1 ? 's' : ''}, ${suggestionsCount} suggestion${suggestionsCount > 1 ? 's' : ''}`, 'warn');
            setMobileBadge(String(totalIssues));
        } else if (warningsCount > 0) {
            setResultsBadge(`${warningsCount} warning${warningsCount > 1 ? 's' : ''}`, 'warn');
            setMobileBadge(String(totalIssues));
        } else {
            setResultsBadge(`${totalIssues} suggestion${totalIssues > 1 ? 's' : ''}`, 'neutral');
            setMobileBadge(String(totalIssues));
        }

        let html = '';

        // Section A: Compact Verdict Strip
        const verdictClass = totalIssues === 0 ? 'report-verdict-ok' : 'report-verdict-warn';
        const verdictSummary = totalIssues === 0
            ? 'Syntax is valid and no static anti-patterns were found.'
            : `Syntax is valid. Found ${totalIssues} item${totalIssues > 1 ? 's' : ''} to review.`;

        html += `
            <div class="report-section ${verdictClass}">
                <div class="section-row-between">
                    <h3 class="section-title">Python syntax verified</h3>
                    <span class="verdict-status-text is-ok">AST valid</span>
                </div>
                <p class="section-subtitle">${verdictSummary}</p>
                <div class="metric-strip">
                    <span class="metric-pair"><span class="metric-label">Lines:</span> <span class="metric-value">${linesCount}</span></span>
                    <span class="metric-pair"><span class="metric-label">Mode:</span> <span class="metric-value">${isStudentMode ? 'Student' : 'Developer'}</span></span>
                    <span class="metric-pair"><span class="metric-label">Findings:</span> <span class="metric-value">${totalIssues}</span></span>
                </div>
            </div>
        `;

        // Section B: Program Execution Output (if present)
        if (data.execution) {
            html += buildExecutionOutputHtml(data.execution);
        }

        // Section C: Algorithmic Complexity
        if (data.complexity) {
            const comp = data.complexity;
            const isHighComplexity = comp.max_loop_depth >= 2 || comp.has_recursion;

            html += `
                <div class="report-section">
                    <div class="section-row-between">
                        <h3 class="section-title">Complexity estimation</h3>
                        <span class="verdict-status-text ${isHighComplexity ? 'is-warn' : 'is-ok'}">Time: ${escapeHtml(comp.estimated_time)}</span>
                    </div>
                    <p class="section-subtitle">${escapeHtml(comp.summary)}</p>
                    <div class="metric-strip">
                        <span class="metric-pair"><span class="metric-label">Max loop depth:</span> <span class="metric-value">${comp.max_loop_depth}</span></span>
                        <span class="metric-pair"><span class="metric-label">Total loops:</span> <span class="metric-value">${comp.total_loops}</span></span>
                        <span class="metric-pair"><span class="metric-label">Recursion:</span> <span class="metric-value">${comp.has_recursion ? 'Yes' : 'None'}</span></span>
                    </div>
                    ${isStudentMode ? `
                        <div class="guidance-note">
                            <span class="guidance-note-title">Learning note</span>
                            ${escapeHtml(comp.student_hint)}
                        </div>
                    ` : `
                        <div class="guidance-note">
                            <span class="guidance-note-title">Technical note</span>
                            ${escapeHtml(comp.developer_note)}
                        </div>
                    `}
                </div>
            `;
        }

        // Section D: Static Quality Issues & Interactive Explanations
        if (data.issues && data.issues.length > 0) {
            html += `
                <div class="issues-heading-bar">
                    Static quality and pattern findings (${data.issues.length})
                </div>
            `;

            data.issues.forEach((issue, index) => {
                let badgeClass = 'badge-pill-warning';
                let severityLabel = 'Warning';
                if (issue.severity === 'security') {
                    badgeClass = 'badge-pill-danger';
                    severityLabel = 'Security';
                } else if (issue.severity === 'suggestion') {
                    badgeClass = 'badge-pill-info';
                    severityLabel = 'Suggestion';
                }

                const lineNum = issue.line ? parseInt(issue.line, 10) : null;
                const lineControl = lineNum
                    ? `<button type="button" class="line-jump-btn" data-line="${lineNum}" title="Jump to line ${lineNum} in editor">Line ${lineNum}</button>`
                    : '';

                html += `
                    <article class="issue-item" id="issue-card-${index}">
                        <div class="section-row-between">
                            <h3 class="section-title">${formatInlineCode(issue.title)}</h3>
                            <div class="issue-badges-row">
                                <span class="badge-pill ${badgeClass}">${severityLabel}</span>
                                ${lineControl}
                            </div>
                        </div>
                        <p class="issue-message">${formatInlineCode(issue.message)}</p>
                        <div class="issue-actions-toolbar">
                            <button type="button" class="btn-action-small btn-why" data-index="${index}" aria-expanded="false" aria-controls="ai-panel-${index}">
                                <span>Explain concept</span>
                            </button>
                            <button type="button" class="btn-action-small btn-suggest" data-index="${index}" aria-expanded="false" aria-controls="ai-panel-${index}">
                                <span>View suggested fix</span>
                            </button>
                        </div>
                        <div class="ai-interactive-panel" id="ai-panel-${index}" style="display: none;"></div>
                    </article>
                `;
            });
        } else {
            html += `
                <div class="clean-code-banner">
                    No static anti-patterns, unsafe calls, or style issues detected.
                </div>
            `;
        }

        resultsOutput.innerHTML = html;
        attachLineJumpListeners();
        attachInteractiveListeners();
    }

    /**
     * Attach click listeners to Line N buttons so users can jump straight to offending lines
     */
    function attachLineJumpListeners() {
        document.querySelectorAll('.line-jump-btn[data-line]').forEach((btn) => {
            btn.addEventListener('click', () => {
                jumpToLine(btn.getAttribute('data-line'));
            });
        });
    }

    /**
     * Reset open button visual/ARIA state on an issue item
     */
    function resetIssueButtons(index) {
        const card = document.getElementById(`issue-card-${index}`);
        if (!card) return;
        card.querySelectorAll('.btn-action-small').forEach((button) => {
            button.classList.remove('is-open');
            button.setAttribute('aria-expanded', 'false');
        });
    }

    /**
     * Attach click handlers for Explain Concept and View Suggested Fix buttons
     */
    function attachInteractiveListeners() {
        document.querySelectorAll('.btn-why').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const index = parseInt(btn.getAttribute('data-index'), 10);
                const issue = currentAnalysisData.issues[index];
                const panel = document.getElementById(`ai-panel-${index}`);

                if (panel.style.display === 'flex' && panel.getAttribute('data-active') === 'why') {
                    panel.style.display = 'none';
                    panel.removeAttribute('data-active');
                    resetIssueButtons(index);
                    return;
                }

                resetIssueButtons(index);
                btn.classList.add('is-open');
                btn.setAttribute('aria-expanded', 'true');

                panel.style.display = 'flex';
                panel.setAttribute('data-active', 'why');
                panel.innerHTML = `
                    <div class="ai-loading-box">
                        <span class="loading-spinner" aria-hidden="true"></span>
                        <span>Loading concept explanation and hints...</span>
                    </div>
                `;

                try {
                    const response = await fetch(`${API_BASE_URL}/explain`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            code: currentRawCode,
                            issue: issue,
                            mode: modeSelect.value
                        })
                    });

                    if (!response.ok) throw new Error('Failed to generate explanation');
                    const data = await response.json();
                    renderExplanation(panel, data.result);
                } catch (err) {
                    panel.innerHTML = `<div class="error-message-box">Could not load explanation: ${escapeHtml(err.message)}</div>`;
                }
            });
        });

        document.querySelectorAll('.btn-suggest').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const index = parseInt(btn.getAttribute('data-index'), 10);
                const issue = currentAnalysisData.issues[index];
                const panel = document.getElementById(`ai-panel-${index}`);

                if (panel.style.display === 'flex' && panel.getAttribute('data-active') === 'suggest') {
                    panel.style.display = 'none';
                    panel.removeAttribute('data-active');
                    resetIssueButtons(index);
                    return;
                }

                resetIssueButtons(index);
                btn.classList.add('is-open');
                btn.setAttribute('aria-expanded', 'true');

                panel.style.display = 'flex';
                panel.setAttribute('data-active', 'suggest');
                panel.innerHTML = `
                    <div class="ai-loading-box">
                        <span class="loading-spinner" aria-hidden="true"></span>
                        <span>Preparing suggested improvement...</span>
                    </div>
                `;

                try {
                    const response = await fetch(`${API_BASE_URL}/suggest`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            code: currentRawCode,
                            issue: issue
                        })
                    });

                    if (!response.ok) throw new Error('Failed to generate improvement');
                    const data = await response.json();
                    renderSuggestion(panel, data.result);
                } catch (err) {
                    panel.innerHTML = `<div class="error-message-box">Could not load suggestion: ${escapeHtml(err.message)}</div>`;
                }
            });
        });
    }

    /**
     * Renders educational concept explanation with step-by-step hint disclosure in Student Mode
     */
    function renderExplanation(panel, result) {
        const isStudentMode = modeSelect.value === 'student';
        const hints = Array.isArray(result.hints) ? result.hints : [];
        let hintsHtml = '';

        if (hints.length > 0) {
            const total = hints.length;
            const initialVisible = isStudentMode ? 1 : total;

            hintsHtml = `
                <div class="hints-section">
                    <div class="hints-header-row">
                        <span class="hints-title">${isStudentMode ? 'Step-by-step hints' : 'Refactoring recommendations'}</span>
                    </div>
                    <div class="hints-list">
                        ${hints.map((hint, i) => `
                            <div class="hint-step" id="hint-step-${i}" ${i >= initialVisible ? 'hidden' : ''}>
                                <div class="hint-step-number">${isStudentMode ? `Hint ${i + 1} of ${total}` : `Step ${i + 1}`}</div>
                                <div class="hint-step-content">${formatInlineCode(hint)}</div>
                            </div>
                        `).join('')}
                    </div>
                    ${isStudentMode && total > 1 ? `
                        <button type="button" class="btn-reveal-hint" data-revealed="1" data-total="${total}">
                            Show next hint (2 of ${total})
                        </button>
                    ` : ''}
                </div>
            `;
        }

        const sourceLabel = result.source === 'live_ai' ? 'Source: Live AI' : 'Source: Offline knowledge engine';

        panel.innerHTML = `
            <div class="ai-drawer-header">
                <div class="ai-drawer-meta">
                    <span>Concept</span>
                    <span>${sourceLabel}</span>
                </div>
                <h4 class="ai-drawer-title">${escapeHtml(result.concept)}</h4>
            </div>
            <p class="ai-explanation-text">${formatInlineCode(result.explanation)}</p>
            ${hintsHtml}
        `;

        const revealBtn = panel.querySelector('.btn-reveal-hint');
        if (revealBtn) {
            revealBtn.addEventListener('click', () => {
                const current = parseInt(revealBtn.getAttribute('data-revealed'), 10);
                const total = parseInt(revealBtn.getAttribute('data-total'), 10);
                const steps = panel.querySelectorAll('.hint-step');
                if (current < steps.length) {
                    steps[current].removeAttribute('hidden');
                }
                const nextCount = current + 1;
                if (nextCount >= total) {
                    revealBtn.remove();
                } else {
                    revealBtn.setAttribute('data-revealed', String(nextCount));
                    revealBtn.textContent = `Show next hint (${nextCount + 1} of ${total})`;
                }
            });
        }
    }

    /**
     * Renders improved code replacement with Copy and 1-click Apply to Editor
     */
    function renderSuggestion(panel, result) {
        const comparisonText = result.complexity_comparison ? escapeHtml(result.complexity_comparison) : 'Optimized solution';
        const sourceLabel = result.source === 'live_ai' ? 'Source: Live AI' : 'Source: Offline knowledge engine';

        panel.innerHTML = `
            <div class="ai-drawer-header">
                <div class="ai-drawer-meta">
                    <span>Suggested improvement</span>
                    <span>${sourceLabel}</span>
                </div>
                <h4 class="ai-drawer-title">${comparisonText}</h4>
            </div>
            <p class="ai-explanation-text">${formatInlineCode(result.explanation)}</p>
            <div class="code-preview-block">
                <div class="code-preview-header">
                    <span>Python</span>
                    <div class="code-preview-actions">
                        <button type="button" class="btn-copy" id="btn-copy-fix">Copy</button>
                        <button type="button" class="btn-apply" id="btn-apply-fix">Apply to Editor</button>
                    </div>
                </div>
                <pre class="code-preview-pre"><code>${escapeHtml(result.improved_code)}</code></pre>
            </div>
        `;

        const copyBtn = panel.querySelector('.btn-copy');
        if (copyBtn) {
            copyBtn.addEventListener('click', async () => {
                try {
                    await navigator.clipboard.writeText(result.improved_code);
                    copyBtn.textContent = 'Copied';
                    setTimeout(() => { copyBtn.textContent = 'Copy'; }, 2000);
                } catch (_) {
                    copyBtn.textContent = 'Copy failed';
                    setTimeout(() => { copyBtn.textContent = 'Copy'; }, 2000);
                }
            });
        }

        const applyBtn = panel.querySelector('.btn-apply');
        if (applyBtn) {
            applyBtn.addEventListener('click', () => {
                codeInput.value = result.improved_code;
                highlightedLine = null;
                updateCounters();
                btnAnalyze.click();
            });
        }
    }

    /**
     * Display actionable recovery panel when backend server is unreachable
     */
    function displayConnectionError(error) {
        placeholderState.style.display = 'none';
        resultsOutput.style.display = 'flex';
        setResultsBadge('Backend offline', 'error');
        setMobileBadge('!');

        resultsOutput.innerHTML = `
            <div class="report-section report-verdict-error">
                <div class="section-row-between">
                    <h3 class="section-title">Backend connection failed</h3>
                    <span class="badge-pill badge-pill-danger">Unreachable</span>
                </div>
                <p class="section-subtitle">Unable to reach <code>${escapeHtml(API_BASE_URL)}</code>.</p>
            </div>
            <div class="report-section">
                <div class="error-message-box">
                    ${escapeHtml(error.message || 'Network request failed.')}
                </div>
                <div class="error-help-hint">
                    <strong>How to recover locally:</strong>
                    <ol class="connection-steps">
                        <li>Open a terminal in the project root.</li>
                        <li>Run <code>.\\.venv\\Scripts\\uvicorn backend.main:app --reload --port 8000</code>.</li>
                        <li>Select <strong>Analyze Code</strong> again once the server responds.</li>
                    </ol>
                </div>
            </div>
        `;
    }

    /**
     * RUN CODE BUTTON HANDLER
     * Code execution is disabled in the public demo; explains why and offers static analysis.
     */
    if (btnRun) {
        btnRun.addEventListener('click', () => {
            switchMobileTab('results');

            placeholderState.style.display = 'none';
            resultsOutput.style.display = 'flex';
            setResultsBadge('Execution off', 'warn');

            resultsOutput.innerHTML = `
                <div class="report-section report-verdict-warn">
                    <div class="section-row-between">
                        <h3 class="section-title">Code execution is disabled</h3>
                        <span class="badge-pill badge-pill-warning">Public demo</span>
                    </div>
                    <p class="section-subtitle">
                        To keep the hosted server safe, untrusted code is never executed directly. Static syntax, complexity, and quality checks remain available.
                    </p>
                    <div>
                        <button type="button" class="btn-primary" id="btn-demo-analyze-prompt">
                            <span>Run Static Analysis</span>
                        </button>
                    </div>
                </div>
            `;

            const demoAnalyzePrompt = document.getElementById('btn-demo-analyze-prompt');
            if (demoAnalyzePrompt) {
                demoAnalyzePrompt.addEventListener('click', () => {
                    btnAnalyze.click();
                });
            }
        });
    }

    /**
     * ANALYZE CODE BUTTON HANDLER
     */
    if (btnAnalyze) {
        btnAnalyze.addEventListener('click', async () => {
            const selectedLang = languageSelect.value;
            const selectedMode = modeSelect.value;
            const rawCode = codeInput.value;

            if (selectedLang !== 'python') {
                switchMobileTab('results');
                showUnsupportedLanguage(selectedLang);
                return;
            }

            if (!rawCode.trim()) {
                switchMobileTab('results');
                showEmptyInputMessage();
                codeInput.focus();
                return;
            }

            setAnalyzeLoading(true);
            switchMobileTab('results');

            placeholderState.style.display = 'none';
            resultsOutput.style.display = 'flex';
            resultsOutput.innerHTML = `
                <div class="loading-container">
                    <div class="loading-spinner-large" aria-hidden="true"></div>
                    <p>Analyzing Python syntax and static patterns...</p>
                    <span class="loading-subtext">Checking AST, loop nesting depth, and quality rules</span>
                </div>
            `;

            try {
                const response = await fetch(`${API_BASE_URL}/analyze`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        code: rawCode,
                        language: selectedLang,
                        mode: selectedMode
                    })
                });

                if (!response.ok) {
                    throw new Error(`Server returned HTTP ${response.status} (${response.statusText})`);
                }

                const data = await response.json();
                displayAnalysisResults(data, rawCode);
            } catch (error) {
                console.error('Analysis request failed:', error);
                displayConnectionError(error);
            } finally {
                setAnalyzeLoading(false);
            }
        });
    }

    /**
     * Re-run analysis display when switching between Student and Developer modes
     */
    modeSelect.addEventListener('change', () => {
        if (resultsOutput.style.display === 'flex' && codeInput.value.trim()) {
            btnAnalyze.click();
        }
    });

    /**
     * Check whether the backend health endpoint responds
     */
    async function checkBackendConnection() {
        const statusIcon = connectionIndicator ? connectionIndicator.querySelector('.status-icon') : null;
        if (connectionIndicator) {
            connectionIndicator.setAttribute('data-state', 'checking');
        }
        try {
            const response = await fetch(`${API_BASE_URL}/health`);
            if (response.ok) {
                const data = await response.json();
                if (data.status === 'healthy') {
                    backendStatusText.textContent = 'Backend connected';
                    if (connectionIndicator) {
                        connectionIndicator.setAttribute('data-state', 'connected');
                    }
                    if (statusIcon) {
                        statusIcon.innerHTML = '<polyline points="20 6 9 17 4 12"></polyline>';
                    }
                    return;
                }
            }
            backendStatusText.textContent = 'Backend offline';
            if (connectionIndicator) {
                connectionIndicator.setAttribute('data-state', 'offline');
            }
            if (statusIcon) {
                statusIcon.innerHTML = '<circle cx="12" cy="12" r="9"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line>';
            }
        } catch (_) {
            backendStatusText.textContent = 'Backend offline';
            if (connectionIndicator) {
                connectionIndicator.setAttribute('data-state', 'offline');
            }
            if (statusIcon) {
                statusIcon.innerHTML = '<circle cx="12" cy="12" r="9"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line>';
            }
        }
    }

    /**
     * Generate structured Markdown report of the analysis
     */
    function generateMarkdownReport(data, rawCode) {
        const timestamp = new Date().toLocaleString();
        const linesCount = rawCode.split('\n').length;
        const charCount = rawCode.length;
        const modeText = modeSelect.options[modeSelect.selectedIndex].text;
        const activeFileName = fileNameEl ? fileNameEl.textContent : 'solution.py';

        let md = `# Code Analysis & Learning Report\n\n`;
        md += `- **File Analyzed:** \`${activeFileName}\`\n`;
        md += `- **Generated On:** ${timestamp}\n`;
        md += `- **Language:** Python 3\n`;
        md += `- **Analysis Mode:** ${modeText}\n`;
        md += `- **Code Volume:** ${linesCount} lines (${charCount} characters)\n\n`;
        md += `---\n\n`;

        // 1. Syntax
        md += `## 1. Syntax Verification\n\n`;
        if (data.syntax && data.syntax.is_valid) {
            md += `**Status:** Valid Syntax\n\n`;
            md += `> ${data.syntax.message}\n\n`;
        } else if (data.syntax) {
            md += `**Status:** Syntax Error Detected\n\n`;
            md += `- **Error Type:** ${data.syntax.error_type || 'SyntaxError'}\n`;
            md += `- **Location:** Line ${data.syntax.line || '?'}, Column ${data.syntax.column || '?'}\n`;
            md += `- **Message:** ${data.syntax.message}\n`;
            if (data.syntax.details) {
                md += `\n\`\`\`python\n${data.syntax.details}\n\`\`\`\n\n`;
            }
        }

        // 2. Execution Output
        if (data.execution) {
            md += `## 2. Program Execution Output\n\n`;
            md += `- **Exit Code:** ${data.execution.exit_code}\n`;
            md += `- **Execution Time:** ${data.execution.execution_time_ms} ms\n`;
            md += `- **Sandbox Status:** ${data.execution.status.toUpperCase()}\n\n`;
            md += `\`\`\`text\n`;
            if (data.execution.stdout) {
                md += data.execution.stdout;
            } else if (data.execution.stderr) {
                md += data.execution.stderr;
            } else {
                md += `(Program executed successfully with no print output)\n`;
            }
            md += `\`\`\`\n\n`;
        }

        // 3. Complexity
        if (data.complexity) {
            md += `## 3. Algorithmic Complexity\n\n`;
            md += `- **Estimated Time:** **${data.complexity.estimated_time}**\n`;
            md += `- **Max Loop Nesting Depth:** ${data.complexity.max_loop_depth}\n`;
            md += `- **Total Loops:** ${data.complexity.total_loops}\n`;
            md += `- **Recursion:** ${data.complexity.has_recursion ? 'Detected' : 'None'}\n`;
            md += `- **Summary:** ${data.complexity.summary}\n\n`;
        }

        // 4. Issues & Warnings
        const issues = data.issues || [];
        md += `## 4. Static Quality Warnings & Recommendations (${issues.length})\n\n`;
        if (issues.length === 0) {
            md += `No code smells or anti-patterns detected. Code is clean and idiomatic.\n\n`;
        } else {
            issues.forEach((issue, i) => {
                const lineInfo = issue.line ? ` (Line ${issue.line})` : '';
                md += `### ${i + 1}. [${issue.severity.toUpperCase()}] ${issue.title}${lineInfo}\n\n`;
                md += `- **Diagnostic:** ${issue.message}\n`;
                if (issue.student_hint) {
                    md += `- **Learning Hint:** ${issue.student_hint}\n`;
                }
                if (issue.suggestion) {
                    md += `- **Recommended Fix:** ${issue.suggestion}\n`;
                }
                md += `\n`;
            });
        }

        md += `---\n\n`;
        md += `## 5. Submitted Source Code\n\n`;
        md += `\`\`\`python\n${rawCode}\n\`\`\`\n\n`;
        md += `---\n`;
        md += `*Report generated by AI Code Analyzer & Learning Assistant.*\n`;

        return md;
    }

    /**
     * Trigger browser file download for report
     */
    function downloadReportFile(content, filename = 'code_analysis_report.md') {
        const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    if (btnExportReport) {
        btnExportReport.addEventListener('click', () => {
            if (!currentAnalysisData) return;
            const reportMd = generateMarkdownReport(currentAnalysisData, currentRawCode);
            downloadReportFile(reportMd);
        });
    }

    // Initial state
    updateCounters();
    checkBackendConnection();
});
