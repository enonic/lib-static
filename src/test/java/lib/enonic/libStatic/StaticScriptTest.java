package lib.enonic.libStatic;

import com.enonic.xp.testing.ScriptRunnerSupport;

public class StaticScriptTest
    extends ScriptRunnerSupport
{
    @Override
    public String getScriptTestFile()
    {
        return "/test/static-test.js";
    }
}
