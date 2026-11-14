import json,os,subprocess,tempfile,sys
SDK="/Users/jnuyens/src/gsd-plugin/bin/bm-sdk"
# (config-get path, inline fallback, composite key)
KEYS=[("workflow.skip_discuss","false","skip_discuss"),("workflow.ui_phase","true","ui_phase"),
("workflow.code_review","true","code_review"),("workflow.ui_review","true","ui_review"),
("workflow.use_worktrees","true","use_worktrees"),("context_window","200000","context_window"),
("workflow.security_enforcement","true","security_enforcement"),("workflow.security_asvs_level","1","security_asvs_level"),
("workflow.security_block_on","high","security_block_on"),("workflow.ui_safety_gate","true","ui_safety_gate"),
("workflow.discuss_mode","discuss","discuss_mode"),("workflow.context_coverage_gate","true","context_coverage_gate"),
("workflow.code_review_depth","","code_review_depth"),("workflow.auto_advance","false","auto_advance"),
("workflow.node_repair","true","node_repair"),("workflow._auto_chain_active","false","auto_chain_active")]
W=lambda d:{"workflow":d}
FIX={
"no-config":None,"empty-obj":{},"empty-workflow":W({}),
"all-true":W({k.split('.')[1]:True for k,_,_ in KEYS if k.startswith("workflow.") and k not in("workflow.security_asvs_level","workflow.security_block_on","workflow.discuss_mode","workflow.code_review_depth")}),
"all-false":W({k.split('.')[1]:False for k,_,_ in KEYS if k.startswith("workflow.") and k not in("workflow.security_asvs_level","workflow.security_block_on","workflow.discuss_mode","workflow.code_review_depth")}),
"string-bools":W({"use_worktrees":"false","code_review":"no","ui_phase":"off","auto_advance":"true","node_repair":"0","skip_discuss":"yes"}),
"nulls":W({"use_worktrees":None,"code_review":None,"auto_advance":None,"discuss_mode":None,"code_review_depth":None}),
"values":{"context_window":1000000,"workflow":{"security_asvs_level":2,"security_block_on":"low","discuss_mode":"assumptions","code_review_depth":"deep"}},
"odd-values":{"context_window":"500000","workflow":{"code_review_depth":"","discuss_mode":""}},
"malformed":"{not json",
}
def norm(s):
    s=s.strip()
    try: return json.dumps(json.loads(s))
    except Exception: return s
bad=0
for name,cfg in FIX.items():
    d=tempfile.mkdtemp(); os.makedirs(d+"/.planning")
    if cfg is not None:
        open(d+"/.planning/config.json","w").write(cfg if isinstance(cfg,str) else json.dumps(cfg))
    comp=subprocess.run([SDK,"query","check.config-gates","--project-dir",d],capture_output=True,text=True)
    cj=json.loads(comp.stdout) if comp.returncode==0 and comp.stdout.strip() else None
    for path,fb,ck in KEYS:
        r=subprocess.run([SDK,"query","config-get",path,"--project-dir",d],capture_output=True,text=True)
        old=r.stdout.strip() if r.returncode==0 else fb
        new="<composite-failed>" if cj is None else (json.dumps(cj[ck]) if not isinstance(cj[ck],(str,)) else cj[ck])
        if isinstance(cj and cj[ck],bool): new=str(cj[ck]).lower()
        o=old; 
        if norm(o)!=norm(new) and o!=new:
            bad+=1; print(f"DIFF {name:15} {path:34} old={o!r:12} new={new!r}")
print("diffs:",bad)
