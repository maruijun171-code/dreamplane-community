import test from "node:test";
import assert from "node:assert/strict";
import {repository} from "../lib/github.js";

test("GitHub publication creates one non-forced branch update", async () => {
  const calls = [];
  const fetcher = async (url, options) => {
    const path = new URL(url).pathname.split("/dreamplane-community")[1];
    const body = options.body ? JSON.parse(options.body) : null;
    calls.push({path, method:options.method, body});
    const responses = {
      "/git/blobs":{sha:"blob"}, "/git/trees":{sha:"tree2"},
      "/git/commits":{sha:"commit2"}, "/git/refs/heads/main":{object:{sha:"commit2"}}
    };
    return Response.json(responses[path]);
  };
  const repo = repository("test-token", fetcher);
  assert.equal(await repo.commit({sha:"commit1",tree:"tree1"},{"index.html":"page"},
    [{path:"assets/downloads/a.bin",data:btoa("file")}],"publish"), "commit2");
  assert.deepEqual(calls.map(c => c.path), ["/git/blobs","/git/trees","/git/commits","/git/refs/heads/main"]);
  assert.equal(calls[1].body.base_tree, "tree1");
  assert.deepEqual(calls[2].body.parents, ["commit1"]);
  assert.equal(calls[3].body.force, false);
});