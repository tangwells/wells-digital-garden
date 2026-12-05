(() => {
  const base = window.WELLS_GARDEN_BASE || "/";
  const currentId = window.WELLS_GARDEN_CURRENT;
  const navigationStateKey = "wells-garden:navigation:v1";
  let data = null;
  let mountedGraph = null;
  let modalGraph = null;

  const escapeHtml = (value) =>
    String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");

  async function loadData() {
    const response = await fetch(`${base}site.json`, { cache: "no-cache" });
    if (!response.ok) throw new Error(`Unable to load site data: ${response.status}`);
    data = await response.json();
  }

  function initDrawers() {
    const body = document.body;
    const scrim = document.querySelector("#drawer-scrim");
    const close = () => {
      body.classList.remove("left-open", "right-open");
      scrim.hidden = true;
    };
    document.querySelector("#open-left")?.addEventListener("click", () => {
      body.classList.add("left-open");
      body.classList.remove("right-open");
      scrim.hidden = false;
    });
    document.querySelector("#open-right")?.addEventListener("click", () => {
      body.classList.add("right-open");
      body.classList.remove("left-open");
      scrim.hidden = false;
    });
    scrim?.addEventListener("click", close);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") close();
    });
    return close;
  }

  function initSearch(closeDrawer) {
    const input = document.querySelector("#site-search");
    const results = document.querySelector("#search-results");
    if (!input || !results) return;
    let timer;

    const render = (query) => {
      const normalized = query.trim().toLocaleLowerCase("zh-CN");
      if (!normalized) {
        results.hidden = true;
        results.innerHTML = "";
        return;
      }
      const matches = data.posts
        .map((post) => {
          const title = post.title.toLocaleLowerCase("zh-CN");
          const text = post.text.toLocaleLowerCase("zh-CN");
          const tags = post.tags.join(" ").toLocaleLowerCase("zh-CN");
          let score = 0;
          if (title.includes(normalized)) score += 20;
          if (tags.includes(normalized)) score += 8;
          if (text.includes(normalized)) score += 4;
          for (const token of normalized.split(/\s+/)) {
            if (title.includes(token)) score += 4;
            if (text.includes(token)) score += 1;
          }
          return { post, score };
        })
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 18);

      results.hidden = false;
      results.innerHTML = matches.length
        ? matches
            .map(
              ({ post }) => `
                <a class="search-result" href="${escapeHtml(post.url)}">
                  <strong>${escapeHtml(post.title)}</strong>
                  <small>${escapeHtml(post.excerpt || post.tags.join(" · "))}</small>
                </a>`
            )
            .join("")
        : '<div class="search-empty">没有匹配的已发布笔记。</div>';
    };

    input.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => render(input.value), 80);
    });
    input.addEventListener("focus", () => input.value && render(input.value));
    input.addEventListener("keydown", (event) => {
      if (event.key === "Escape") results.hidden = true;
      if (event.key === "Enter") {
        results.querySelector("a")?.click();
      }
    });
    results.addEventListener("click", (event) => {
      if (event.target.closest("a")) closeDrawer();
    });
    document.addEventListener("keydown", (event) => {
      const target = event.target;
      const typing = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
      if (event.key === "/" && !typing) {
        event.preventDefault();
        input.focus();
      }
    });
    document.addEventListener("click", (event) => {
      if (!event.target.closest(".search-box")) results.hidden = true;
    });
  }

  function initNavigationState() {
    const groups = [...document.querySelectorAll("[data-nav-group]")];
    if (!groups.length) return;
    let state = {};
    try {
      const stored = JSON.parse(sessionStorage.getItem(navigationStateKey) || "{}");
      if (stored && typeof stored === "object" && !Array.isArray(stored)) state = stored;
    } catch {
      state = {};
    }
    for (const group of groups) {
      if (state[group.dataset.navGroup] === true) group.open = true;
    }
    for (const group of groups) {
      group.addEventListener("toggle", () => {
        state[group.dataset.navGroup] = group.open;
        try {
          sessionStorage.setItem(navigationStateKey, JSON.stringify(state));
        } catch {
          // Keep the in-memory state when storage is unavailable.
        }
      });
    }
  }

  function ensureHeadingIds() {
    const article = document.querySelector("#article-content");
    if (!article) return [];
    const headings = [...article.querySelectorAll("h2, h3, h4")];
    const used = new Set();
    for (const heading of headings) {
      if (!heading.id) {
        let slug = heading.textContent
          .normalize("NFKC")
          .toLocaleLowerCase("zh-CN")
          .replace(/[^\p{Letter}\p{Number}\s_-]/gu, "")
          .trim()
          .replace(/\s+/g, "-");
        slug ||= "section";
        let candidate = slug;
        let index = 2;
        while (used.has(candidate)) candidate = `${slug}-${index++}`;
        heading.id = candidate;
      }
      used.add(heading.id);
    }
    return headings;
  }

  function initArticleAnchors() {
    const headings = ensureHeadingIds();
    if (!headings.length) return;
    if (location.hash) {
      const id = decodeURIComponent(location.hash.slice(1));
      window.setTimeout(() => document.getElementById(id)?.scrollIntoView(), 0);
    }
  }

  function highlightFootnoteReturn(target) {
    const block =
      target.closest("p, li, blockquote, td, h2, h3, h4") ||
      target.closest("#article-content");
    if (!block) return;
    const targetRect = target.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(block);
    const lineRect =
      [...range.getClientRects()].find(
        (rect) => targetRect.top < rect.bottom && targetRect.bottom > rect.top
      ) || targetRect;
    document.querySelector(".footnote-return-highlight")?.remove();
    const highlight = document.createElement("span");
    highlight.className = "footnote-return-highlight";
    highlight.setAttribute("aria-hidden", "true");
    Object.assign(highlight.style, {
      left: `${lineRect.left + window.scrollX - 3}px`,
      top: `${lineRect.top + window.scrollY - 2}px`,
      width: `${lineRect.width + 6}px`,
      height: `${lineRect.height + 4}px`
    });
    document.body.append(highlight);
    window.setTimeout(() => highlight.remove(), 2800);
  }

  function initFootnoteReturns() {
    document.querySelectorAll(".footnote-backref").forEach((link) => {
      link.addEventListener("click", (event) => {
        const id = decodeURIComponent(link.hash.slice(1));
        const target = document.getElementById(id);
        if (!target) return;
        event.preventDefault();
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        target.scrollIntoView({
          block: "center",
          behavior: reduceMotion ? "auto" : "smooth"
        });
        highlightFootnoteReturn(target);
        history.replaceState(null, "", link.hash);
      });
    });
  }

  function initProgress() {
    const bar = document.querySelector(".reading-progress span");
    if (!bar) return;
    const update = () => {
      const height = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = `${height > 0 ? Math.min(100, (window.scrollY / height) * 100) : 0}%`;
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
  }

  class ForceGraph {
    constructor(svg) {
      this.svg = svg;
      this.nodes = [];
      this.links = [];
      this.width = 320;
      this.height = 230;
      this.scale = 1;
      this.panX = 0;
      this.panY = 0;
      this.pointer = null;
      this.renderSvg();
      this.bindNavigation();
    }

    renderSvg() {
      this.svg.innerHTML = `
        <g class="graph-viewport">
          <g class="graph-links"></g>
          <g class="graph-nodes"></g>
        </g>`;
      this.viewport = this.svg.querySelector(".graph-viewport");
      this.linksLayer = this.svg.querySelector(".graph-links");
      this.nodesLayer = this.svg.querySelector(".graph-nodes");
    }

    bindNavigation() {
      this.svg.addEventListener("wheel", (event) => {
        event.preventDefault();
        const factor = event.deltaY > 0 ? 0.9 : 1.1;
        this.scale = Math.max(0.55, Math.min(2.2, this.scale * factor));
        this.applyTransform();
      });
      this.svg.addEventListener("pointerdown", (event) => {
        if (event.target.closest(".graph-node")) return;
        this.pointer = { x: event.clientX, y: event.clientY, panX: this.panX, panY: this.panY };
        this.svg.setPointerCapture(event.pointerId);
      });
      this.svg.addEventListener("pointermove", (event) => {
        if (!this.pointer) return;
        this.panX = this.pointer.panX + event.clientX - this.pointer.x;
        this.panY = this.pointer.panY + event.clientY - this.pointer.y;
        this.applyTransform();
      });
      this.svg.addEventListener("pointerup", () => {
        this.pointer = null;
      });
      this.svg.addEventListener("pointercancel", () => {
        this.pointer = null;
      });
    }

    applyTransform() {
      if (this.viewport) {
        const centerX = this.width / 2;
        const centerY = this.height / 2;
        this.viewport.setAttribute(
          "transform",
          `translate(${centerX + this.panX} ${centerY + this.panY}) scale(${this.scale}) translate(${
            -centerX
          } ${-centerY})`
        );
      }
    }

    setGraph(nodes, links, centerId = null) {
      const box = this.svg.getBoundingClientRect();
      this.width = Math.max(240, box.width || this.svg.viewBox.baseVal.width || 320);
      this.height = Math.max(170, box.height || this.svg.viewBox.baseVal.height || 230);
      this.svg.setAttribute("viewBox", `0 0 ${this.width} ${this.height}`);
      this.scale = 1;
      this.panX = 0;
      this.panY = 0;
      this.applyTransform();

      const nodeMap = new Map(
        nodes.map((node, index) => {
          const angle = (index / Math.max(1, nodes.length)) * Math.PI * 2;
          const radius = node.id === centerId ? 0 : Math.min(this.width, this.height) * 0.34;
          return [
            node.id,
            {
              ...node,
              x: this.width / 2 + Math.cos(angle) * radius + (Math.random() - 0.5) * 8,
              y: this.height / 2 + Math.sin(angle) * radius + (Math.random() - 0.5) * 8,
              vx: 0,
              vy: 0
            }
          ];
        })
      );
      this.nodes = [...nodeMap.values()];
      this.links = links
        .map((link) => ({
          ...link,
          source: nodeMap.get(link.source),
          target: nodeMap.get(link.target)
        }))
        .filter((link) => link.source && link.target);
      this.simulate();
      this.draw(centerId);
    }

    simulate() {
      const nodes = this.nodes;
      const links = this.links;
      if (!nodes.length) return;
      const centerX = this.width / 2;
      const centerY = this.height / 2;
      for (let step = 0; step < 220; step += 1) {
        const alpha = 0.08 * (1 - step / 220) + 0.008;
        for (let i = 0; i < nodes.length; i += 1) {
          for (let j = i + 1; j < nodes.length; j += 1) {
            const a = nodes[i];
            const b = nodes[j];
            let dx = a.x - b.x;
            let dy = a.y - b.y;
            const distance = Math.max(12, Math.hypot(dx, dy));
            const force = 1650 / (distance * distance);
            dx /= distance;
            dy /= distance;
            a.vx += dx * force;
            a.vy += dy * force;
            b.vx -= dx * force;
            b.vy -= dy * force;
          }
        }
        for (const link of links) {
          const dx = link.target.x - link.source.x;
          const dy = link.target.y - link.source.y;
          const distance = Math.max(1, Math.hypot(dx, dy));
          const force = (distance - 72) * 0.012;
          link.source.vx += (dx / distance) * force;
          link.source.vy += (dy / distance) * force;
          link.target.vx -= (dx / distance) * force;
          link.target.vy -= (dy / distance) * force;
        }
        for (const node of nodes) {
          node.vx += (centerX - node.x) * 0.0008;
          node.vy += (centerY - node.y) * 0.0008;
          node.vx *= 0.78;
          node.vy *= 0.78;
          node.x = Math.max(16, Math.min(this.width - 16, node.x + node.vx * alpha * 10));
          node.y = Math.max(16, Math.min(this.height - 16, node.y + node.vy * alpha * 10));
        }
      }
    }

    draw(centerId) {
      const ns = "http://www.w3.org/2000/svg";
      this.linksLayer.replaceChildren();
      this.nodesLayer.replaceChildren();
      for (const link of this.links) {
        const line = document.createElementNS(ns, "line");
        line.setAttribute(
          "class",
          link.kind === "domain" ? "graph-link graph-domain-link" : "graph-link"
        );
        line.setAttribute("x1", link.source.x);
        line.setAttribute("y1", link.source.y);
        line.setAttribute("x2", link.target.x);
        line.setAttribute("y2", link.target.y);
        this.linksLayer.append(line);
      }
      for (const node of this.nodes) {
        const isDomain = node.kind === "domain";
        const group = document.createElementNS(ns, "g");
        group.setAttribute(
          "class",
          `graph-node${isDomain ? " graph-domain" : ""}${node.id === centerId ? " current" : ""}`
        );
        group.setAttribute("transform", `translate(${node.x} ${node.y})`);
        if (isDomain) {
          const domainLabel = `${node.title} · ${node.count}`;
          const circle = document.createElementNS(ns, "circle");
          circle.setAttribute("class", "graph-domain-shape");
          circle.setAttribute("r", 7);
          const text = document.createElementNS(ns, "text");
          text.setAttribute("class", "graph-label");
          text.setAttribute("x", 8);
          text.setAttribute("y", 2);
          text.textContent = domainLabel;
          group.setAttribute("role", "img");
          group.setAttribute("aria-label", `${node.title}，${node.count} 篇公开笔记`);
          group.append(circle, text);
          this.nodesLayer.append(group);
          continue;
        }
        group.setAttribute("role", "link");
        group.setAttribute("tabindex", "0");
        group.setAttribute("aria-label", node.title);
        group.dataset.url = node.url;
        const circle = document.createElementNS(ns, "circle");
        circle.setAttribute("r", node.id === centerId ? 7 : 4.5 + Math.min(3, node.degree * 0.5));
        circle.setAttribute("fill", node.id === centerId ? "#a54c2d" : "#8a9b86");
        const label = document.createElementNS(ns, "text");
        label.setAttribute("class", "graph-label");
        label.setAttribute("x", 8);
        label.setAttribute("y", 2);
        label.textContent =
          node.title.length > 13 ? `${node.title.slice(0, 13)}…` : node.title;
        group.append(circle, label);
        group.addEventListener("click", () => {
          window.location.href = node.url;
        });
        group.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            window.location.href = node.url;
          }
        });
        this.nodesLayer.append(group);
      }
    }

    setMode(mode) {
      const postNodes = data.posts.map((post) => ({
        id: post.id,
        title: post.title,
        url: post.url,
        degree: data.edges.filter((edge) => edge.source === post.id || edge.target === post.id).length
      }));
      if (mode === "global" || !currentId) {
        const domainNodes = data.navigation.domains.map((group) => ({
          id: `area:${group.tag}`,
          title: group.name,
          count: group.posts.length,
          kind: "domain"
        }));
        const domainEdges = data.navigation.domains.flatMap((group) =>
          group.posts.map((post) => ({
            source: `area:${group.tag}`,
            target: post.id,
            kind: "domain"
          }))
        );
        const globalNodes = [...postNodes, ...domainNodes];
        this.setGraph(globalNodes, [...data.edges, ...domainEdges], currentId);
        return globalNodes.length;
      }
      const neighborIds = new Set([currentId]);
      const localLinks = data.edges.filter((edge) => {
        if (edge.source === currentId || edge.target === currentId) {
          neighborIds.add(edge.source);
          neighborIds.add(edge.target);
          return true;
        }
        return false;
      });
      const localNodes = postNodes.filter((node) => neighborIds.has(node.id));
      this.setGraph(localNodes, localLinks, currentId);
      return localNodes.length;
    }
  }

  function initGraph() {
    const svg = document.querySelector("#graph-svg");
    if (svg) {
      const empty = document.querySelector(".graph-empty");
      mountedGraph = new ForceGraph(svg);
      const count = mountedGraph.setMode("local");
      if (empty) empty.hidden = count > 1;
      window.addEventListener("resize", () => mountedGraph?.setMode("local"));
    }

    const modal = document.querySelector("#graph-modal");
    const modalSvg = document.querySelector("#graph-modal-svg");
    const modalTitle = document.querySelector("#graph-modal-title");
    if (!modal || !modalSvg || !modalTitle) return;
    const open = (mode) => {
      modalTitle.textContent = mode === "global" ? "全站关系图谱" : "关联笔记";
      modal.hidden = false;
      document.body.style.overflow = "hidden";
      if (!modalGraph) modalGraph = new ForceGraph(modalSvg);
      window.requestAnimationFrame(() => modalGraph.setMode(mode));
    };
    const close = () => {
      modal.hidden = true;
      document.body.style.overflow = "";
    };
    document.querySelector("#expand-graph")?.addEventListener("click", () => open("local"));
    document.querySelectorAll("[data-open-global]").forEach((button) =>
      button.addEventListener("click", () => open("global"))
    );
    document.querySelector("#close-graph")?.addEventListener("click", close);
    modal?.addEventListener("click", (event) => {
      if (event.target === modal) close();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !modal.hidden) close();
    });
  }

  async function main() {
    const closeDrawer = initDrawers();
    initProgress();
    initNavigationState();
    try {
      await loadData();
    } catch (error) {
      console.error(error);
      return;
    }
    initSearch(closeDrawer);
    initArticleAnchors();
    initFootnoteReturns();
    initGraph();
  }

  main();
})();
