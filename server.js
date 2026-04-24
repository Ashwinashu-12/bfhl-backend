const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

// ✅ Validate edge
function isValidEdge(edge) {
    if (typeof edge !== "string") return false;

    const trimmed = edge.trim();
    const regex = /^[A-Z]->[A-Z]$/;

    if (!regex.test(trimmed)) return false;

    const [p, c] = trimmed.split("->");
    if (p === c) return false;

    return true;
}

// ✅ Main logic
function processData(data) {
    let invalid_entries = [];
    let duplicate_edges = [];
    let seen = new Set();
    let validEdges = [];

    // Step 1: validation + duplicates
    for (let edge of data) {
        if (typeof edge !== "string") {
            invalid_entries.push(edge);
            continue;
        }

        let trimmed = edge.trim();

        if (!isValidEdge(trimmed)) {
            invalid_entries.push(edge);
            continue;
        }

        if (seen.has(trimmed)) {
            if (!duplicate_edges.includes(trimmed)) {
                duplicate_edges.push(trimmed);
            }
            continue;
        }

        seen.add(trimmed);
        validEdges.push(trimmed);
    }

    // Step 2: graph
    let children = {};
    let parent = {};

    for (let edge of validEdges) {
        let [p, c] = edge.split("->");

        // multi-parent case
        if (parent[c]) continue;

        parent[c] = p;

        if (!children[p]) children[p] = [];
        children[p].push(c);
    }

    // Step 3: nodes
    let nodes = new Set();
    Object.keys(children).forEach(n => nodes.add(n));
    Object.keys(parent).forEach(n => nodes.add(n));

    let processed = new Set();
    let hierarchies = [];

    let total_trees = 0;
    let total_cycles = 0;
    let largest_tree_root = "";
    let maxDepth = 0;

    // DFS for depth + cycle
    function dfs(node, path) {
        if (path.has(node)) return { cycle: true };

        path.add(node);

        let subtree = {};
        let depth = 1;

        if (children[node]) {
            let maxChildDepth = 0;

            for (let child of children[node]) {
                let res = dfs(child, new Set(path));

                if (res.cycle) return { cycle: true };

                subtree[child] = res.tree;
                maxChildDepth = Math.max(maxChildDepth, res.depth);
            }

            depth += maxChildDepth;
        }

        return { tree: subtree, depth };
    }

    // BFS for group
    function getGroup(start) {
        let queue = [start];
        let group = new Set();

        while (queue.length) {
            let node = queue.shift();
            if (group.has(node)) continue;

            group.add(node);

            if (children[node]) {
                for (let c of children[node]) queue.push(c);
            }

            for (let ch in parent) {
                if (parent[ch] === node) queue.push(ch);
            }
        }

        return group;
    }

    // Process components
    for (let node of nodes) {
        if (processed.has(node)) continue;

        let group = getGroup(node);
        group.forEach(n => processed.add(n));

        let roots = [...group].filter(n => !parent[n]);

        let root = roots.length
            ? roots.sort()[0]
            : [...group].sort()[0];

        let result = dfs(root, new Set());

        if (result.cycle) {
            total_cycles++;
            hierarchies.push({
                root,
                tree: {},
                has_cycle: true
            });
        } else {
            total_trees++;

            if (
                result.depth > maxDepth ||
                (result.depth === maxDepth && root < largest_tree_root)
            ) {
                maxDepth = result.depth;
                largest_tree_root = root;
            }

            hierarchies.push({
                root,
                tree: { [root]: result.tree },
                depth: result.depth
            });
        }
    }

    return {
        user_id: "ashwinkumarbhandari_28122005",
        email_id: "ab8123@srmist.edu.in",
        college_roll_number: "RA2311028020040",
        hierarchies,
        invalid_entries,
        duplicate_edges,
        summary: {
            total_trees,
            total_cycles,
            largest_tree_root
        }
    };
}

// ✅ API route (SAFE)
app.post("/bfhl", (req, res) => {
    try {
        console.log("BODY:", req.body);

        if (!req.body || !Array.isArray(req.body.data)) {
            return res.status(400).json({
                error: "Invalid input format. Expected { data: [...] }"
            });
        }

        const result = processData(req.body.data);
        res.json(result);

    } catch (err) {
        console.error("ERROR:", err);
        res.status(500).json({ error: "Server error" });
    }
});

// ✅ Start server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});