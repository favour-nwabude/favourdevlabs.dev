---
title: "Java Rejects Repeated Names in the Same Scope—Unless a Nested Class Shields Them"
description: "How JLS SE 27 §6.4 restricts reusing local, parameter, exception, and local-type names—and when a nested class acts as a shield."
pubDate: 2026-12-07
tags: ["java", "jls"]
draft: false
---

Reusing a name in Java can hide an outer declaration or fail to compile outright.

You have written code like this in a constructor:

```java
this.first = first;
```

That compiles because Java lets a parameter share a name with a field (Part 2 covers why). Try the same thing inside a method:

```java
void run(int n) {
    int n = 2;
}
```

That fails to compile. Both snippets reuse a name, yet Java accepts one and rejects the other.

Java refuses to let you reuse the name of a formal parameter, a local variable, an exception parameter, or a local class or interface within its scope—unless the new declaration sits inside a nested or anonymous class inside that scope. That enclosing nested or anonymous class acts as a shield.

This article walks through the four rules in **Section 6.4 of the Java Language Specification (JLS SE 27)** using actual compiler diagnostics. Part 2 covers fields, separate scopes, and lambdas.

## What Shadowing Means

A **scope** is the region of code where a declared name can be referenced by its **simple name** (a bare identifier without dots, such as `x`, `count`, or `country`). A **qualified name** joins identifiers with dots (`Test.x`, `System.out`), where the prefix names the context containing the trailing member.

Shadowing occurs when a declaration in an inner scope reuses a name declared in an outer scope. Within the inner declaration's scope, the simple name resolves to the inner declaration; outside that inner region (where the outer declaration remains in scope), the outer name can still be reached.

## Five Declarations Reached Only by Simple Name

Under JLS SE 27, five kinds of declarations can be referenced only by a simple name—never a qualified name. Local classes and local interfaces are not members of any package, class, or interface.

| Kind | Where Declared | Example |
| :--- | :--- | :--- |
| **Local variable** | Block statement (§14.4), basic `for` (§14.14.1), enhanced `for` (§14.14.2), try-with-resources (§14.20.3), or pattern (§14.30.1) | `int n = 1;` |
| **Formal parameter** | Method, constructor, or lambda parameter list (bound per invocation/call) | `void run(int n)` |
| **Exception parameter** | Single parameter in a `catch` clause (§14.20), including multi-catch clauses | `catch (Exception e)` |
| **Local class** | Normal class, `enum`, or `record` declared directly inside a block (§14.3) | `class Local { }` |
| **Local interface** | Interface (not an annotation interface) declared directly inside a block (§14.3) | `interface Shape { }` |

## Four Rules Governing Name Reuse in Scope

In JLS §6.4, reusing a name in the same block is rejected as a duplicate declaration, and reusing a name from an enclosing declaration is disallowed at compile time unless the new declaration sits inside a nested or anonymous class (or local interface) within that scope.

| Rule | Protected Name | Disallowed In | Allowed When Inside |
| :--- | :--- | :--- | :--- |
| **1** | Formal parameter | Body of its method, constructor, or lambda | A class or interface declared within that body |
| **2** | Local variable | Its scope (a block-level variable: from declaration to end of the block; `for` and pattern variables follow their own rules, §6.3) | A class or interface within that scope |
| **3** | Exception parameter | Its `catch` block | A class or interface within that block |
| **4** | Local class or interface | Its scope | A class or interface within that scope |

## Running the Examples

I saved each listing as `DemoN.java` in `proot-distro` Ubuntu inside Termux and compiled/executed it with `javac` and `java`. Passing the `.java` file compiles it to a `.class` file; running `java DemoN` executes the class name without an extension. A clean `javac` run prints nothing.

## Rule 1: A Formal Parameter's Name Cannot Be Reused in Its Body

Declaring a new variable with the same name as a formal parameter inside the body of that method, constructor, or lambda produces a compile-time error.

```java
// Demo1.java
class Demo1 {
    void run(int n) {
        int n = 2;
    }
}
```

```text
$ javac Demo1.java
Demo1.java:3: error: variable n is already defined in method run(int)
        int n = 2;
            ^
1 error
```

The compiler flags `int n = 2;` because `n` is already defined as the parameter of `run(int)`. The same restriction applies to constructors and lambdas.

**The shield exception:** If the new declaration sits inside a nested or anonymous class (or local interface) declared within that body, it is permitted because that inner class introduces its own class body. An anonymous class has no explicit name and is instantiated in a single expression, such as `new Runnable() { ... }`.

```java
// Demo2.java
class Demo2 {
    void outer(int n) {
        Runnable r = new Runnable() {
            @Override
            public void run() {
                int n = 2;
                System.out.println(n);
            }
        };
        r.run();
    }

    public static void main(String[] args) {
        new Demo2().outer(1);
    }
}
```

```text
$ javac Demo2.java
$ java Demo2
2
```

`Demo2.java` compiles cleanly and prints `2`. Inside `Runnable.run()`, `n` refers to the local variable declared in that method's body (its value is `2`), while `outer`'s parameter `n` remains untouched in `outer`.

## Rule 2: A Local Variable's Name Cannot Be Reused Within Its Scope

Reusing a block-level local variable's name to declare a new variable within its scope—running from its declaration to the end of the enclosing block—causes a compile-time error.

```java
// Demo3.java
class Demo3 {
    void run() {
        int n = 1;
        int n = 2;
    }
}
```

```text
$ javac Demo3.java
Demo3.java:4: error: variable n is already defined in method run()
        int n = 2;
            ^
1 error
```

Because the second `n` is declared inside the scope of the first `n` in `run()`, `javac` rejects it immediately.

**The shield exception:** A nested or anonymous class (or local interface) placed inside the first variable's scope allows the inner declaration without colliding with the outer variable.

```java
// Demo4.java
class Demo4 {
    void outer() {
        int n = 1;
        Runnable r = new Runnable() {
            @Override
            public void run() {
                int n = 2;
                System.out.println(n);
            }
        };
        r.run();
        System.out.println(n);
    }

    public static void main(String[] args) {
        new Demo4().outer();
    }
}
```

```text
$ javac Demo4.java
$ java Demo4
2
1
```

`run()` prints `2` from its own local `n`, and the statement after `r.run()` prints `1` from `outer`'s local `n`.

## Rule 3: An Exception Parameter's Name Cannot Be Reused in Its `catch` Block

Declaring a new variable with the same name as a `catch` parameter inside that `catch` block fails to compile. The `catch` clause consists of the `catch` keyword, the parameter in parentheses, and the block that follows.

```java
// Demo5.java
class Demo5 {
    void run() {
        try {
            throw new Exception();
        } catch (Exception e) {
            int e = 1;
        }
    }
}
```

```text
$ javac Demo5.java
Demo5.java:6: error: variable e is already defined in method run()
            int e = 1;
                ^
1 error
```

`javac` reports that `e` is already defined in `run()`, without explicitly stating that the prior `e` is the exception parameter of the `catch` clause. Placing the inner declaration inside a nested or anonymous class within the `catch` block follows the same shield rule.

## Rule 4: A Local Class or Interface Name Cannot Be Reused Within Its Scope

Rule 4 applies to **type names** (local classes and local interfaces) rather than variable names. Do not reuse the name of an in-scope local class or local interface to declare another local class or local interface within that scope unless the new declaration sits inside a nested or anonymous class (or local interface) within that scope.

The following example keeps a local class `Local` in scope and declares another class named `Local` inside an anonymous class within that scope.

```java
// Demo6.java
class Demo6 {
    void run() {
        class Local { }
        Runnable r = new Runnable() {
            @Override
            public void run() {
                class Local { }
                System.out.println("inner Local declared fine");
            }
        };
        r.run();
    }

    public static void main(String[] args) {
        new Demo6().run();
    }
}
```

```text
$ javac Demo6.java
$ java Demo6
inner Local declared fine
```

The shield has one exception for local classes: a class declared inside the local class itself cannot reuse its name. Moving the inner `Local` into the body of `Local` makes `javac` report `class Local is already defined in method run()`.

## One Shield Across All Four Rules

Across JLS §6.4, a formal parameter, local variable, exception parameter, or local class/interface can share a name with an inner declaration when that inner declaration sits inside a nested or anonymous class (or local interface) within the outer scope—covering both local/member class or interface declarations (§14.3) and anonymous class declarations (§15.9.5).

## Verification

* **Specification:** The Java Language Specification, SE 27
* **Compiler:** `javac 21.0.10`
* **Runtime:** `openjdk version "21.0.10" 2026-01-20`

Each example in this article was compiled and executed on this environment (`javac 21.0.10` / `java 21.0.10` on Ubuntu in `proot-distro`), while referencing JLS SE 27 (`javac` is on JDK 21 rather than SE 27).

## What Comes Next

Part 1 covered the four rules that restrict reusing a name within its scope and how a nested or anonymous class acts as a shield. Part 2 covers fields, separate scopes, lambdas, pattern variables, and imports: [Same Name, Different Scope: How Java Decides Which Declaration Wins](https://favourdevlabs.dev/treatises/java-shadowing-part-2/).

## Sources

* The Java Language Specification, SE 27: §4.12.3, §6.2, §6.3, §6.4, §14.3, §14.4, §14.14.1, §14.14.2, §14.20, §14.20.3, §14.30.1, §15.9.5, §15.27.1. [https://docs.oracle.com/javase/specs/jls/se27/html/jls-6.html](https://docs.oracle.com/javase/specs/jls/se27/html/jls-6.html)
