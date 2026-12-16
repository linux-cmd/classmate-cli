import ast, json, math, operator
def symbolic(task):
    import sympy as s
    x=s.Symbol("x",real=True)
    domain=s.S.Reals
    def build(node):
        nonlocal domain
        op=node["op"]
        if op=="x": return x
        if op=="pi": return s.pi
        if "l" not in node:
            parts=op.split(".")
            return s.Rational(int("".join(parts)),10**len(parts[1]) if len(parts)>1 else 1)
        a=build(node["l"])
        if "r" in node:
            b=build(node["r"])
            if op=="/":
                if b.is_zero: raise ValueError("Division by zero")
                domain=domain-s.solveset(b,x,domain=s.S.Reals)
            return {"+":operator.add,"-":operator.sub,"*":operator.mul,"/":operator.truediv,"^":operator.pow}[op](a,b)
        if op in ("sqrt","log"):
            domain=domain.intersect(s.solve_univariate_inequality(a>=0 if op=="sqrt" else a>0,x,relational=False))
        return {"neg":operator.neg,"sin":s.sin,"cos":s.cos,"exp":s.exp,"log":s.log,"sqrt":s.sqrt}[op](a)
    action=task["action"]
    if action=="determinant":
        f=s.Matrix(task["matrix"])
        result=f.det()
    else:
        f=build(task["tree"])
        if domain==s.S.EmptySet or f.has(s.zoo,s.nan,s.oo): raise ValueError("Undefined on the real domain")
        if action=="limit" and domain!=s.S.Reals and not isinstance(domain,s.Union): raise ValueError("Use a two-sided real neighborhood")
        def limit():
            p=s.Integer(task["point"])
            left=s.limit(f,x,p,dir="-")
            right=s.limit(f,x,p,dir="+")
            if left!=right: raise ValueError("One-sided limits differ")
            return right
        result={"simplify":lambda:s.simplify(f),"expand":lambda:s.expand(f),"factor":lambda:s.factor(f),"solve":lambda:s.solveset(f,x,domain=domain),"derivative":lambda:s.diff(f,x),"integral":lambda:s.integrate(f,x),"limit":limit,"approximate":lambda:s.N(f,12)}[action]()
    if result.has(s.zoo,s.nan): raise ValueError("Undefined result")
    return {"input":s.latex(f),"tex":s.latex(result),"result":str(result),"domain":str(domain)}

# This is a deliberately small interpreter. No compiled user code or dynamic name lookup.
def program(code,tests):
    if len(code)>2400: raise ValueError("Source limit")
    tree=ast.parse(code)
    if sum(1 for _ in ast.walk(tree))>140: raise ValueError("Program too large")
    calls={"sum":sum,"len":len,"min":min,"max":max,"abs":abs,"sqrt":math.sqrt,"round":round,"sorted":sorted}
    ops={ast.Add:operator.add,ast.Sub:operator.sub,ast.Mult:operator.mul,ast.Div:operator.truediv,ast.Mod:operator.mod,ast.Pow:operator.pow}
    output=[]
    def bound(v):
        if type(v) not in (int,float) or abs(v)>1e12 or not math.isfinite(v): raise ValueError("Expected bounded real number")
        return v
    for values,expected in tests:
        names={"values":values}
        def read(n):
            if type(n)==ast.Constant: return bound(n.value)
            if type(n)==ast.Name and n.id in names:return names[n.id]
            if type(n)==ast.List: return [bound(read(v)) for v in n.elts]
            if type(n)==ast.Subscript: return bound(read(n.value)[read(n.slice)])
            if type(n)==ast.UnaryOp and type(n.op)==ast.USub:return -bound(read(n.operand))
            if type(n)==ast.BinOp and type(n.op) in ops:
                a,b=bound(read(n.left)),bound(read(n.right))
                if type(n.op)==ast.Pow and abs(b)>10:raise ValueError("Power too large")
                return bound(ops[type(n.op)](a,b))
            if type(n)==ast.Call and type(n.func)==ast.Name and not n.keywords and n.func.id in calls:
                args=[read(v) for v in n.args]
                if n.func.id=="round" and len(args)>1 and abs(args[1])>12: raise ValueError("Precision limit")
                v=calls[n.func.id](*args)
                return v if type(v)==list else bound(v)
            raise ValueError("Unsupported expression. Use the listed numeric operations.")
        for stmt in tree.body:
            if type(stmt)==ast.Assign and len(stmt.targets)==1 and type(stmt.targets[0])==ast.Name:
                name=stmt.targets[0].id
                if not name.isalpha() or name=="values":raise ValueError("Use a simple variable name")
                names[name]=read(stmt.value)
            elif type(stmt)==ast.Expr and type(stmt.value)==ast.Call and type(stmt.value.func)==ast.Name and stmt.value.func.id=="print" and not stmt.value.keywords:
                output.append(" ".join(str(read(v)) for v in stmt.value.args))
            else:raise ValueError("Only assignments and print calls are allowed")
            if sum(map(len,output))>3000:raise ValueError("Output limit")
        result=bound(names.get("answer"))
        output.append(f"{'PASS' if math.isclose(result,expected,abs_tol=1e-8) else 'TRY AGAIN'}   {values} → {result}   expected {expected}")
    return {"result":"\n".join(output)}
def run_task(payload):
    task=json.loads(payload)
    data=program(task["code"],task["tests"]) if "code" in task else symbolic(task)
    out=json.dumps(data)
    if len(out)>8000:raise ValueError("Result too large")
    return out

